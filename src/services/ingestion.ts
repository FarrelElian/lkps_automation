import * as fs from 'fs';
import * as path from 'path';
// Memanfaatkan import bintang dan deteksi default di runtime demi kompatibilitas ESM murni
import * as pdf from 'pdf-parse';
import mammoth from 'mammoth';
import { SOURCE_DIR } from '../config.js';

/**
 * RAG Sliding Window Text Splitter (Implementasi Kustom Mandiri ala RPL)
 * Bertugas memotong teks besar menjadi bagian-bagian kecil (chunk) dengan batasan overlap
 * agar konteks kalimat tidak terputus secara kasar.
 */
class CustomTextSplitter {
    private chunkSize: number;
    private chunkOverlap: number;

    constructor(chunkSize: number = 1500, chunkOverlap: number = 150) {
        this.chunkSize = chunkSize;
        this.chunkOverlap = chunkOverlap;
    }

    /**
     * Memotong teks dengan aman dan menghindari pemotongan kata di tengah-tengah kalimat.
     */
    public splitText(text: string): string[] {
        const chunks: string[] = [];
        let startIndex = 0;

        if (text.length <= this.chunkSize) {
            if (text.trim().length > 0) {
                chunks.push(text.trim());
            }
            return chunks;
        }

        while (startIndex < text.length) {
            let endIndex = startIndex + this.chunkSize;
            
            if (endIndex >= text.length) {
                const chunk = text.substring(startIndex, text.length).trim();
                if (chunk.length > 0) {
                    chunks.push(chunk);
                }
                break; 
            }

            const lastSpace = text.lastIndexOf(' ', endIndex);
            if (lastSpace > startIndex + (this.chunkSize * 0.8)) {
                endIndex = lastSpace;
            }

            const chunk = text.substring(startIndex, endIndex).trim();
            if (chunk.length > 0) {
                chunks.push(chunk);
            }

            const nextStartIndex = endIndex - this.chunkOverlap;
            
            if (nextStartIndex <= startIndex) {
                startIndex = endIndex; 
            } else {
                startIndex = nextStartIndex;
            }
        }

        return chunks;
    }
}

export class DocumentIngestionService {
    
    private async parsePdf(filePath: string): Promise<string> {
        const dataBuffer = fs.readFileSync(filePath);
        // Memastikan bypass tipe data esm/commonjs di runtime
        // @ts-ignore
        const parseFunc = pdf.default || pdf;
        const parsed = await parseFunc(dataBuffer);
        return parsed.text;
    }

    private async parseDocx(filePath: string): Promise<string> {
        const dataBuffer = fs.readFileSync(filePath);
        const result = await mammoth.extractRawText({ buffer: dataBuffer });
        return result.value;
    }

    /**
     * Memproses satu file dokumen secara individual
     */
    public async processDocument(fileName: string): Promise<string[]> {
        const filePath = path.join(SOURCE_DIR, fileName);
        let rawText = '';

        if (fileName.endsWith('.pdf')) {
            rawText = await this.parsePdf(filePath);
        } else if (fileName.endsWith('.docx')) {
            rawText = await this.parseDocx(filePath);
        } else {
            throw new Error(`Format file ${fileName} tidak didukung!`);
        }

        const splitter = new CustomTextSplitter(1500, 150);
        return splitter.splitText(rawText);
    }

    /**
     * METODE REAL-WORLD SIMATAP (RPL Best Practice):
     * Membaca satu folder secara utuh, menyaring dokumen yang valid,
     * mengekstrak semua konten secara dinamis, dan menggabungkan semua potongan teks.
     */
    public async processFolder(folderPath: string): Promise<string[]> {
        console.log(`[SIMATAP Engine] Memulai pemindaian folder repositori: ${folderPath}`);
        
        if (!fs.existsSync(folderPath)) {
            throw new Error(`Folder repositori SIMATAP tidak ditemukan di: ${folderPath}`);
        }

        const files = fs.readdirSync(folderPath);
        let allChunks: string[] = [];

        // Filter file dokumen yang valid saja (.pdf dan .docx)
        const validFiles = files.filter(file => {
            const ext = path.extname(file).toLowerCase();
            return ext === '.pdf' || ext === '.docx';
        });

        if (validFiles.length === 0) {
            console.log("[SIMATAP Warning] Tidak ada dokumen .pdf atau .docx yang ditemukan di dalam folder.");
            return [];
        }

        console.log(`[SIMATAP Engine] Menemukan ${validFiles.length} berkas dokumen akreditasi valid.`);

        // Proses pembacaan file secara berurutan dan gabungkan chunk teksnya
        for (const file of validFiles) {
            const filePath = path.join(folderPath, file);
            console.log(` -> Membaca & mengekstrak konten berkas: ${file}...`);
            try {
                let rawText = '';
                if (file.endsWith('.pdf')) {
                    rawText = await this.parsePdf(filePath);
                } else if (file.endsWith('.docx')) {
                    rawText = await this.parseDocx(filePath);
                }

                // Potong teks dokumen ini menjadi bagian-bagian terpisah
                const splitter = new CustomTextSplitter(1500, 150);
                const fileChunks = splitter.splitText(rawText);
                
                // Tambahkan tanda informasi nama file asal ke setiap chunk (Source Provenance)
                const decoratedChunks = fileChunks.map(chunk => 
                    `[Sumber Berkas: ${file}]\n\n${chunk}`
                );

                allChunks = allChunks.concat(decoratedChunks);
                console.log(`    [SUKSES] Berhasil memotong berkas '${file}' menjadi ${fileChunks.length} chunks.`);
            } catch (error) {
                console.error(`    [EROR] Gagal membaca berkas '${file}':`, error);
                // Graceful Bypass: Jika ada satu file rusak, sistem tetap lanjut membaca file lainnya
            }
        }

        console.log(`[SIMATAP Engine] Total keseluruhan konten tergabung: ${allChunks.length} chunks siap dianalisis RAG.`);
        return allChunks;
    }
}