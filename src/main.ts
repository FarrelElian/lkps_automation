import * as fs from 'fs';
import * as path from 'path';
import { DocumentIngestionService } from './services/ingestion.js';
import { InformationExtractionService } from './services/extraction.js';
import { ExcelOutputService } from './services/outputHandler.js';
import { ProfilDosenLKPS_Schema, DanaOperasionalLKPS_Schema, PrasaranaPembelajaranLKPS_Schema } from './schemas.js';
import { SOURCE_DIR } from './config.js';

// @ts-ignore
import { zodToJsonSchema } from 'zod-to-json-schema';

/**
 * In-Memory Keyword Matcher (Mesin RAG Lokal)
 * Menyisir seluruh potongan dokumen secara cerdas menggunakan kecocokan bobot kata kunci.
 */
function localKeywordSearch(chunks: string[], query: string, limit: number = 4): string[] {
    const keywords = query.toLowerCase().split(/\s+/);
    
    const scoredChunks = chunks.map((chunk, index) => {
        let score = 0;
        const chunkLower = chunk.toLowerCase();
        
        keywords.forEach(keyword => {
            if (keyword.length > 2) { 
                const occurrences = (chunkLower.match(new RegExp(keyword, 'g')) || []).length;
                score += occurrences;
            }
        });
        return { chunk, score, index };
    });

    const sorted = scoredChunks
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score);

    if (sorted.length === 0) {
        return chunks.slice(0, Math.min(chunks.length, limit));
    }

    return sorted.slice(0, limit).map(item => item.chunk);
}

async function bootstrap() {
    console.log("=========================================================================");
    console.log("=== Memulai Otomasi SIMATAP: Otomasi Borang Akreditasi Multi-Prodi ===");
    console.log("=========================================================================");
    
    try {
        const ingestionService = new DocumentIngestionService();
        const extractionService = new InformationExtractionService();
        const excelService = new ExcelOutputService();

        if (!fs.existsSync(SOURCE_DIR)) {
            throw new Error(`Folder sumber tidak ditemukan di: ${SOURCE_DIR}`);
        }

        const files = fs.readdirSync(SOURCE_DIR).filter(file => {
            const ext = path.extname(file).toLowerCase();
            return ext === '.pdf' || ext === '.docx';
        });

        if (files.length === 0) {
            throw new Error(`Folder sumber kosong! Masukkan berkas (.pdf/.docx) ke: ${SOURCE_DIR}`);
        }

        console.log(`[SIMATAP] Menemukan ${files.length} berkas prodi untuk diproses.`);

        // Master lists penampung seluruh data terekstrak dari semua prodi
        const masterDosenList: any[] = [];
        const masterKeuanganList: any[] = [];
        const masterSaranaList: any[] = [];

        for (const file of files) {
            console.log(`\n------------------------------------------------------------`);
            console.log(`[PRODI PIPELINE] Memproses berkas: ${file}`);
            console.log(`------------------------------------------------------------`);

            // 1. Membaca & memotong dokumen tunggal prodi ini
            const chunks = await ingestionService.processDocument(file);
            if (chunks.length === 0) {
                console.log(`[Warning] Berkas ${file} tidak menghasilkan konten teks. Dilewati.`);
                continue;
            }

            // 2. Mengenali Nama Prodi secara otomatis via AI (atau Fallback ke Nama File)
            const prodiName = await extractionService.extractProdiName(chunks.slice(0, 3), file);
            console.log(` -> Nama Program Studi Terdeteksi: "${prodiName}"`);

            // --- PIPELINE EKSTRAKSI KRITERIA 4 (DOSEN) ---
            console.log(` -> [Kriteria 4] Ekstraksi Profil Dosen...`);
            const queryDosen = "nama dosen tetap program studi NIDN pendidikan tertinggi jabatan fungsional bidang keahlian DTPS";
            const chunksDosen = localKeywordSearch(chunks, queryDosen, 5);
            const jsonSchemaDosen = JSON.stringify(zodToJsonSchema(ProfilDosenLKPS_Schema), null, 2);
            
            const rawExtractedDosen = await extractionService.extractData(
                chunksDosen,
                "Ekstrak daftar dosen tetap program studi beserta NIDN, pendidikan terakhir (S2/S3), jabatan fungsional, dan bidang keahlian sesuai konteks dokumen.",
                jsonSchemaDosen
            );

            // Suntikkan Nama Prodi ke setiap baris Dosen
            const listDosen = rawExtractedDosen.daftar_dosen || [];
            listDosen.forEach((d: any) => {
                d.program_studi = prodiName;
                masterDosenList.push(d);
            });
            console.log(`    [SUKSES] Berhasil mengekstrak ${listDosen.length} dosen.`);

            // --- PIPELINE EKSTRAKSI KRITERIA 5.1 (FINANSIAL) ---
            console.log(` -> [Kriteria 5.1] Ekstraksi Biaya Operasional...`);
            const queryKeuangan = "dana operasional alokasi kegiatan pendidikan penelitian pengabdian masyarakat investasi sarana prasarana total rupiah nominal";
            const chunksKeuangan = localKeywordSearch(chunks, queryKeuangan, 4);
            const jsonSchemaKeuangan = JSON.stringify(zodToJsonSchema(DanaOperasionalLKPS_Schema), null, 2);
            
            const rawExtractedKeuangan = await extractionService.extractData(
                chunksKeuangan,
                "Ekstrak rincian biaya operasional pembelajaran, biaya penelitian, biaya pengabdian masyarakat, serta biaya investasi SDM dan sarana prasarana.",
                jsonSchemaKeuangan
            );

            // Suntikkan Nama Prodi ke setiap baris Keuangan
            const listKeuangan = rawExtractedKeuangan.dana_operasional || [];
            listKeuangan.forEach((k: any) => {
                k.program_studi = prodiName;
                masterKeuanganList.push(k);
            });
            console.log(`    [SUKSES] Berhasil mengekstrak ${listKeuangan.length} item alokasi dana.`);

            // --- PIPELINE EKSTRAKSI KRITERIA 5.2 (SARANA PRASARANA) ---
            console.log(` -> [Kriteria 5.2] Ekstraksi Prasarana Pembelajaran...`);
            const querySarana = "jenis prasarana ruang kelas laboratorium kimia fisik organik biomolekular perpustakaan luas m2 kapasitas kondisi";
            const chunksSarana = localKeywordSearch(chunks, querySarana, 4);
            const jsonSchemaSarana = JSON.stringify(zodToJsonSchema(PrasaranaPembelajaranLKPS_Schema), null, 2);
            
            const rawExtractedSarana = await extractionService.extractData(
                chunksSarana,
                "Ekstrak rincian ruang kelas, laboratorium, perpustakaan, luas dalam meter persegi (m2), kapasitas tampung, dan kondisi kelayakan ruang.",
                jsonSchemaSarana
            );

            // Suntikkan Nama Prodi ke setiap baris Sarana
            const listSarana = rawExtractedSarana.prasarana_pembelajaran || [];
            listSarana.forEach((s: any) => {
                s.program_studi = prodiName;
                masterSaranaList.push(s);
            });
            console.log(`    [SUKSES] Berhasil mengekstrak ${listSarana.length} ruang prasarana.`);
        }

        console.log("\n=========================================================================");
        console.log("[Layer 5] Konsolidasi Akhir dan Pengisian Lembar Kerja Excel SIMATAP...");
        console.log(` -> Total Gabungan Dosen Terkumpul: ${masterDosenList.length} baris.`);
        console.log(` -> Total Gabungan Keuangan Terkumpul: ${masterKeuanganList.length} baris.`);
        console.log(` -> Total Gabungan Sarana Terkumpul: ${masterSaranaList.length} baris.`);

        await excelService.writeAllDataToExcel(
            { daftar_dosen: masterDosenList },
            { dana_operasional: masterKeuanganList },
            { prasarana_pembelajaran: masterSaranaList },
            "Template_LKPS_Kosong.xlsx",
            "Hasil_Otomasi_LKPS_Kriteria4_5.xlsx"
        );

        console.log("=========================================================================");
    } catch (error) {
        console.error("Terjadi interupsi pada sistem pipeline SIMATAP:", error);
    }
}

bootstrap();