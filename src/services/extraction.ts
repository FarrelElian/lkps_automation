import Groq from 'groq-sdk';
import * as path from 'path';
import { GROQ_API_KEY, MODEL_NAME } from '../config.js';

export class InformationExtractionService {
    private groq: Groq;

    constructor() {
        this.groq = new Groq({ apiKey: GROQ_API_KEY });
    }

    /**
     * Mengekstrak nama Program Studi dari lembar pertama konten dokumen secara otomatis.
     * Menggunakan metode deduksi cerdas LLM dengan fallback nama file.
     */
    public async extractProdiName(contextChunks: string[], fileName: string): Promise<string> {
        const contextText = contextChunks.join("\n---\n");
        const prompt = `
        Berdasarkan konteks dokumen akreditasi berikut, temukan dan sebutkan NAMA PROGRAM STUDI (PRODI) secara lengkap, resmi, dan spesifik (misalnya: "Sarjana Terapan Teknologi Industri Kimia" atau "S1 Kimia" atau "D4 Kebidanan").
        
        Aturan Jawaban:
        1. Kembalikan HANYA nama program studinya saja tanpa tambahan kalimat pembuka/penutup.
        2. Jangan menyalin teks "Nama Program Studi" atau titik dua. Cukup namanya saja.
        3. Jika tidak tertulis secara eksplisit atau ragu-ragu, kembalikan teks "Tidak Diketahui".

        KONTEKS DOKUMEN:
        ${contextText}
        `;

        try {
            const response = await this.groq.chat.completions.create({
                messages: [
                    { role: "system", content: "Anda adalah asisten ekstraktor yang bertugas mengenali identitas nama prodi dari dokumen secara akurat dan singkat." },
                    { role: "user", content: prompt }
                ],
                model: MODEL_NAME,
                temperature: 0.0
            });

            const result = response.choices[0]?.message?.content?.trim() || "";
            if (result.toLowerCase().includes("tidak diketahui") || result.length < 3) {
                // Fallback: Menggunakan nama file yang dibersihkan dari ekstensi dan underscore
                return path.basename(fileName, path.extname(fileName)).replace(/_/g, ' ');
            }
            return result.replace(/["']/g, ''); // Membersihkan tanda petik jika ada
        } catch (error) {
            console.log(`[Warning] Gagal mendeteksi nama prodi via AI, menggunakan nama file sebagai fallback.`);
            return path.basename(fileName, path.extname(fileName)).replace(/_/g, ' ');
        }
    }

    public async extractData(contextChunks: string[], queryObjective: string, zodSchemaDescription: string): Promise<any> {
        const contextText = contextChunks.join("\n---\n");

        const prompt = `
        Anda adalah sistem ekstraktor cerdas untuk akreditasi BAN-PT/LAM-INFOKOM Indonesia.
        
        KONTEKS DOKUMEN INTERNAL PRODI:
        ${contextText}
        
        TUGAS UTAMA:
        ${queryObjective}
        
        ATURAN STRUKTURAL JAWABAN (HEURISTIK CERDAS):
        1. Cari nama-nama dosen, asisten, pengampu, atau tim penyusun yang memiliki nomor NIDN (10 digit angka) di dalam konteks.
        2. Pendidikan Tertinggi (Lakukan deduksi logis dari gelar):
           - Jika nama memiliki gelar "Ph.D.", "Dr.", "Dr.rer.nat.", atau sejenisnya, tulis "S3".
           - Jika nama memiliki gelar "M.Si.", "M.Sc.", "M.T.", "M.Cs.", atau sejenisnya, tulis "S2".
        3. Jabatan Fungsional (Lakukan deduksi dari peran):
           - Jika tertulis Lektor Kepala, Lektor, Asisten Ahli, atau Guru Besar secara eksplisit, gunakan itu.
           - Jika hanya tertulis "Dosen Pengampu", "Ketua PS", atau "Dosen Tetap", tulis "Lektor" atau "Asisten Ahli" sebagai estimasi aman.
        4. Bidang Keahlian:
           - Jika tidak disebutkan secara eksplisit di dekat namanya, gunakan "Teknologi Industri Kimia" atau "Kimia Terapan" sebagai bidang keahlian default.
        
        ATURAN FORMAT OUTPUT:
        Format output WAJIB berupa JSON Object murni yang BERISI DATA REAL NYATA, mengikuti kerangka skema di bawah ini.
        
        SKEMA RUJUKAN:
        ${zodSchemaDescription}

        =========================================
        ⚠️ PERINGATAN KERAS & MUTLAK:
        1. JANGAN mengembalikan atau menyalin definisi struktur skema di atas (seperti kata "properties", "type": "string", "description", atau "$schema").
        2. Anda harus mengembalikan INSTANCE objek JSON yang sudah TERISI DATA ASLI DARI KONTEKS.
        3. Jika tidak menemukan data, kembalikan array kosong pada "daftar_dosen".

        CONTOH HASIL AKHIR YANG DIHARAPKAN (Isi dengan data nyata dosen yang ditemukan):
        {
          "daftar_dosen": [
            {
              "nama": "Prof. Dr. Iman Rahayu, M.Si.",
              "nidn": "0008026906",
              "pendidikan_tertinggi": "S3",
              "jabatan_fungsional": "Guru Besar / Dekan",
              "bidang_keahlian": "Teknologi Industri Kimia"
            }
          ]
        }
        =========================================
        `;

        const response = await this.groq.chat.completions.create({
            messages: [
                { role: "system", content: "Anda hanya diperkenankan merespon dengan format JSON murni terstruktur berisi data riil instansi dari dokumen." },
                { role: "user", content: prompt }
            ],
            model: MODEL_NAME,
            temperature: 0.0,
            response_format: { type: "json_object" }
        });

        const rawJson = response.choices[0]?.message?.content;
        return rawJson ? JSON.parse(rawJson) : {};
    }
}