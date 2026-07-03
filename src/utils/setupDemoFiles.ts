import * as fs from 'fs';
import * as path from 'path';
import ExcelJS from 'exceljs';
import { TEMPLATE_DIR, SOURCE_DIR } from '../config.js';

/**
 * Script Utility Mandiri ala RPL
 * Berfungsi membuatkan dummy Template LKPS kosong dan dummy Laporan Prodi
 * agar mahasiswa bisa langsung melakukan demo running sistem tanpa hambatan data kosong.
 */
async function generateDemoFiles() {
    console.log("=== Menyiapkan Lingkungan Uji Coba LKPS ===");

    // 1. Membuat Template Excel LKPS Kosong
    const templatePath = path.join(TEMPLATE_DIR, "Template_LKPS_Kosong.xlsx");
    
    if (!fs.existsSync(templatePath)) {
        console.log("[Setup] Membuat file Template_LKPS_Kosong.xlsx...");
        const workbook = new ExcelJS.Workbook();
        
        // Buat sheet bernama 'Kriteria 4' sesuai kebutuhan sistem
        const worksheet = workbook.addWorksheet('Kriteria 4');

        // Desain header tabel LKPS mirip format BAN-PT
        worksheet.getCell('B2').value = "TABEL LKPS KRITERIA 4 - PROFIL DOSEN TETAP PROGRAM STUDI";
        worksheet.getCell('B2').font = { name: 'Arial', size: 12, bold: true };

        worksheet.getCell('B4').value = "No";
        worksheet.getCell('C4').value = "Nama Dosen";
        worksheet.getCell('D4').value = "NIDN";
        worksheet.getCell('E4').value = "Pendidikan Tertinggi";
        worksheet.getCell('F4').value = "Jabatan Fungsional";
        worksheet.getCell('G4').value = "Bidang Keahlian";

        // Tambahkan garis pembatas tipis agar terlihat seperti tabel nyata
        const headerRow = worksheet.getRow(4);
        headerRow.font = { bold: true };
        headerRow.eachCell((cell) => {
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' }
            };
            cell.alignment = { horizontal: 'center' };
        });

        // Set lebar kolom agar rapi saat dibaca di Excel
        worksheet.getColumn('B').width = 5;   // No
        worksheet.getColumn('C').width = 30;  // Nama Dosen
        worksheet.getColumn('D').width = 15;  // NIDN
        worksheet.getColumn('E').width = 25;  // Pendidikan
        worksheet.getColumn('F').width = 25;  // Jabatan
        worksheet.getColumn('G').width = 35;  // Keahlian

        await workbook.xlsx.writeFile(templatePath);
        console.log("[Sukses] Template Excel kosong berhasil dibuat.");
    } else {
        console.log("[Info] Template Excel sudah tersedia.");
    }

    // 2. Membuat file Laporan Dokumen PDF/Docx Uji Coba (Versi Teks Plain untuk Demo)
    const mockDocPath = path.join(SOURCE_DIR, "Laporan_Evaluasi_Diri_Prodi.pdf");
    
    if (!fs.existsSync(mockDocPath)) {
        console.log("[Setup] Harap siapkan dokumen 'Laporan_Evaluasi_Diri_Prodi.pdf' asli prodi.");
        console.log(`[Penting] Letakkan dokumen tersebut di dalam folder: ${SOURCE_DIR}`);
    }

    console.log("=== Setup File Demo Selesai ===");
}

// Eksekusi generator
generateDemoFiles().catch(err => console.error("Gagal melakukan inisialisasi file demo:", err));