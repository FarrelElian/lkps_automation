import * as path from 'path';
import * as fs from 'fs';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';

dotenv.config();

// Menerjemahkan koordinat GPS file modern (import.meta.url) menjadi path folder lokal
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Menentukan folder utama proyek (BASE_DIR) secara aman di lingkungan ESM murni
export const BASE_DIR = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(BASE_DIR, 'data');
export const SOURCE_DIR = path.join(DATA_DIR, 'source_docs');
export const TEMPLATE_DIR = path.join(DATA_DIR, 'templates');
export const OUTPUT_DIR = path.join(DATA_DIR, 'output');

// Buat folder otomatis jika belum tersedia
[SOURCE_DIR, TEMPLATE_DIR, OUTPUT_DIR].forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

export const GROQ_API_KEY = process.env.GROQ_API_KEY || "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";
export const MODEL_NAME = "llama-3.1-8b-instant"; // Menggunakan Llama 3 via Groq API
