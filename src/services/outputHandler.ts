import * as path from 'path';
import * as fs from 'fs';
import ExcelJS from 'exceljs';
import { TEMPLATE_DIR, OUTPUT_DIR } from '../config.js';
import { ProfilDosenLKPS_Schema, DanaOperasionalLKPS_Schema, PrasaranaPembelajaranLKPS_Schema } from '../schemas.js';

export class ExcelOutputService {
    
    /**
     * Normalisasi defensif untuk Data Dosen (Kriteria 4)
     */
    private normalizeDosenData(rawData: any): any {
        const defaultObject = { daftar_dosen: [] };
        if (!rawData) return defaultObject;

        if (Array.isArray(rawData)) {
            return { daftar_dosen: rawData };
        }

        if (typeof rawData === 'object') {
            if (rawData.properties && rawData.properties.daftar_dosen) {
                const innerData = rawData.properties.daftar_dosen;
                return { daftar_dosen: Array.isArray(innerData) ? innerData : [] };
            }

            const list = rawData.daftar_dosen || rawData.daftarDosen || rawData.dosen || rawData.data;
            if (Array.isArray(list)) {
                return { daftar_dosen: list };
            }
        }
        return defaultObject;
    }

    private normalizeKeuanganData(rawData: any): any {
        const defaultObject = { dana_operasional: [] };
        if (!rawData) return defaultObject;

        let list: any[] = [];
        if (Array.isArray(rawData)) {
            list = rawData;
        } else if (typeof rawData === 'object') {
            if (rawData.properties && rawData.properties.dana_operasional) {
                list = Array.isArray(rawData.properties.dana_operasional) ? rawData.properties.dana_operasional : [];
            } else {
                const rawList = rawData.dana_operasional || rawData.danaOperasional || rawData.dana || rawData.keuangan;
                if (Array.isArray(rawList)) {
                    list = rawList;
                }
            }
        }
        return { dana_operasional: list };
    }

    private normalizeSaranaData(rawData: any): any {
        const defaultObject = { prasarana_pembelajaran: [] };
        if (!rawData) return defaultObject;

        let list: any[] = [];
        if (Array.isArray(rawData)) {
            list = rawData;
        } else if (typeof rawData === 'object') {
            if (rawData.properties && rawData.properties.prasarana_pembelajaran) {
                list = Array.isArray(rawData.properties.prasarana_pembelajaran) ? rawData.properties.prasarana_pembelajaran : [];
            } else {
                const rawList = rawData.prasarana_pembelajaran || rawData.prasaranaPembelajaran || rawData.sarana || rawData.prasarana;
                if (Array.isArray(rawList)) {
                    list = rawList;
                }
            }
        }
        return { prasarana_pembelajaran: list };
    }

    private async createDefaultTemplate(templatePath: string): Promise<void> {
        const workbook = new ExcelJS.Workbook();
        
        // 1. MEMBUAT SHEET KRITERIA 4 (PRODI COLUMN INCLUDED)
        const sheetDosen = workbook.addWorksheet('Kriteria 4');
        sheetDosen.getCell('B2').value = "TABEL LKPS KRITERIA 4 - PROFIL DOSEN TETAP PROGRAM STUDI";
        sheetDosen.getCell('B2').font = { name: 'Arial', size: 12, bold: true };
        
        sheetDosen.getCell('B4').value = "No";
        sheetDosen.getCell('C4').value = "Program Studi";
        sheetDosen.getCell('D4').value = "Nama Dosen";
        sheetDosen.getCell('E4').value = "NIDN";
        sheetDosen.getCell('F4').value = "Pendidikan Tertinggi";
        sheetDosen.getCell('G4').value = "Jabatan Fungsional";
        sheetDosen.getCell('H4').value = "Bidang Keahlian";

        sheetDosen.getRow(4).font = { bold: true };
        sheetDosen.getRow(4).eachCell((cell) => {
            cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
        });

        sheetDosen.getColumn('B').width = 5;
        sheetDosen.getColumn('C').width = 25; // Program Studi
        sheetDosen.getColumn('D').width = 30; // Nama Dosen
        sheetDosen.getColumn('E').width = 15; // NIDN
        sheetDosen.getColumn('F').width = 20; // Pendidikan
        sheetDosen.getColumn('G').width = 25; // Jabatan
        sheetDosen.getColumn('H').width = 30; // Keahlian

        // 2. MEMBUAT SHEET KRITERIA 5 (PRODI COLUMN INCLUDED)
        const sheetFasilitas = workbook.addWorksheet('Kriteria 5');
        sheetFasilitas.getCell('B2').value = "TABEL LKPS KRITERIA 5 - KEUANGAN, SARANA DAN PRASARANA";
        sheetFasilitas.getCell('B2').font = { name: 'Arial', size: 12, bold: true };

        sheetFasilitas.getColumn('B').width = 5;
        sheetFasilitas.getColumn('C').width = 25; // Program Studi
        sheetFasilitas.getColumn('D').width = 45; // Alokasi Kegiatan / Jenis Ruang
        sheetFasilitas.getColumn('E').width = 25; // Sumber Dana / Luas (m2)
        sheetFasilitas.getColumn('F').width = 20; // Total Dana / Kapasitas
        sheetFasilitas.getColumn('G').width = 20; // Kondisi

        const dir = path.dirname(templatePath);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        await workbook.xlsx.writeFile(templatePath);
    }
    
    public async writeAllDataToExcel(rawDosen: any, rawKeuangan: any, rawSarana: any, templateName: string, outputName: string): Promise<void> {
        const validatedDosen = ProfilDosenLKPS_Schema.parse(this.normalizeDosenData(rawDosen));
        const validatedKeuangan = DanaOperasionalLKPS_Schema.parse(this.normalizeKeuanganData(rawKeuangan));
        const validatedSarana = PrasaranaPembelajaranLKPS_Schema.parse(this.normalizeSaranaData(rawSarana));

        const templatePath = path.join(TEMPLATE_DIR, templateName);
        const outputPath = path.join(OUTPUT_DIR, outputName);

        if (!fs.existsSync(templatePath)) {
            console.log(`[RPL Self-Healing] File template tidak ditemukan di: ${templatePath}`);
            await this.createDefaultTemplate(templatePath);
        }

        let workbook = new ExcelJS.Workbook();
        await workbook.xlsx.readFile(templatePath);
        
        let sheetDosen = workbook.getWorksheet('Kriteria 4');
        let sheetFasilitas = workbook.getWorksheet('Kriteria 5');

        // CACHE BUSTING: Jika template terdeteksi usang (tidak memiliki header Program Studi di C4), gambar ulang
        if (!sheetDosen || !sheetFasilitas || sheetDosen.getCell('C4').value !== "Program Studi") {
            console.log("[RPL Self-Healing] Mendeteksi berkas template usang. Menggambar ulang template lengkap...");
            await this.createDefaultTemplate(templatePath);
            workbook = new ExcelJS.Workbook();
            await workbook.xlsx.readFile(templatePath);
            sheetDosen = workbook.getWorksheet('Kriteria 4');
            sheetFasilitas = workbook.getWorksheet('Kriteria 5');
        }

        if (sheetDosen) {
            let rowIdx = 5;
            validatedDosen.daftar_dosen.forEach((dosen, index) => {
                const row = sheetDosen!.getRow(rowIdx);
                row.getCell(2).value = index + 1;
                row.getCell(3).value = dosen.program_studi || "Tidak Diketahui";
                row.getCell(4).value = dosen.nama;
                row.getCell(5).value = dosen.nidn;
                row.getCell(6).value = dosen.pendidikan_tertinggi;
                row.getCell(7).value = dosen.jabatan_fungsional;
                row.getCell(8).value = dosen.bidang_keahlian;

                // Terapkan border dan perataan secara dinamis agar terlihat cantik dan rapi
                row.eachCell((cell) => {
                    cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
                    cell.alignment = { vertical: 'middle' };
                });
                row.commit();
                rowIdx++;
            });
        }

        if (sheetFasilitas) {
            // Bersihkan baris-baris lama jika ada untuk menghindari penumpukan data
            for (let i = 4; i <= 200; i++) {
                sheetFasilitas.getRow(i).values = [];
            }

            // Tulis Judul Utama
            sheetFasilitas.getCell('B2').value = "TABEL LKPS KRITERIA 5 - KEUANGAN, SARANA DAN PRASARANA";
            sheetFasilitas.getCell('B2').font = { name: 'Arial', size: 12, bold: true };

            // 1. TULIS TABEL 5.1 DANA OPERASIONAL
            sheetFasilitas.getCell('B4').value = "Tabel 5.1 Dana Operasional";
            sheetFasilitas.getCell('B4').font = { bold: true };
            
            sheetFasilitas.getCell('B5').value = "No";
            sheetFasilitas.getCell('C5').value = "Program Studi";
            sheetFasilitas.getCell('D5').value = "Alokasi Kegiatan";
            sheetFasilitas.getCell('E5').value = "Sumber Dana";
            sheetFasilitas.getCell('F5').value = "Total Dana (Rp)";

            sheetFasilitas.getRow(5).font = { bold: true };
            sheetFasilitas.getRow(5).eachCell((cell) => {
                cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
            });

            let keuanganRowIdx = 6;
            validatedKeuangan.dana_operasional.forEach((dana, index) => {
                const row = sheetFasilitas!.getRow(keuanganRowIdx);
                row.getCell(2).value = index + 1;
                row.getCell(3).value = dana.program_studi || "Tidak Diketahui";
                row.getCell(4).value = dana.alokasi_kegiatan;
                row.getCell(5).value = dana.sumber_dana;
                
                let parsedTotal = dana.total_dana;
                if (typeof parsedTotal === 'string') {
                    const cleanStr = parsedTotal.replace(/[^0-9]/g, '');
                    parsedTotal = cleanStr ? parseInt(cleanStr, 10) : 0;
                } else if (typeof parsedTotal !== 'number') {
                    parsedTotal = 0;
                }
                
                row.getCell(6).value = parsedTotal;
                row.getCell(6).numFmt = '_($* #,##0_);_($* (#,##0);_($* "-"_);_(@_)';
                
                row.eachCell((cell) => {
                    cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
                    cell.alignment = { vertical: 'middle' };
                });
                row.commit();
                keuanganRowIdx++;
            });

            // 2. TULIS TABEL 5.2 PRASARANA PEMBELAJARAN SECARA DINAMIS DI BAWAHNYA
            let saranaHeaderTitleIdx = keuanganRowIdx + 2;
            let saranaHeaderIdx = keuanganRowIdx + 3;

            sheetFasilitas.getCell(`B${saranaHeaderTitleIdx}`).value = "Tabel 5.2 Prasarana Pembelajaran";
            sheetFasilitas.getCell(`B${saranaHeaderTitleIdx}`).font = { bold: true };

            sheetFasilitas.getCell(`B${saranaHeaderIdx}`).value = "No";
            sheetFasilitas.getCell(`C${saranaHeaderIdx}`).value = "Program Studi";
            sheetFasilitas.getCell(`D${saranaHeaderIdx}`).value = "Jenis Ruang";
            sheetFasilitas.getCell(`E${saranaHeaderIdx}`).value = "Luas (m2)";
            sheetFasilitas.getCell(`F${saranaHeaderIdx}`).value = "Kapasitas";
            sheetFasilitas.getCell(`G${saranaHeaderIdx}`).value = "Kondisi";

            sheetFasilitas.getRow(saranaHeaderIdx).font = { bold: true };
            sheetFasilitas.getRow(saranaHeaderIdx).eachCell((cell) => {
                cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
                cell.alignment = { horizontal: 'center', vertical: 'middle' };
            });

            let saranaRowIdx = saranaHeaderIdx + 1;
            validatedSarana.prasarana_pembelajaran.forEach((sarana, index) => {
                const row = sheetFasilitas!.getRow(saranaRowIdx);
                row.getCell(2).value = index + 1;
                row.getCell(3).value = sarana.program_studi || "Tidak Diketahui";
                row.getCell(4).value = sarana.jenis_ruang;
                
                let parsedLuas = sarana.luas;
                if (typeof parsedLuas === 'string') {
                    const cleanLuas = parsedLuas.replace(/[^0-9]/g, '');
                    parsedLuas = cleanLuas ? parseInt(cleanLuas, 10) : 0;
                } else if (typeof parsedLuas !== 'number') {
                    parsedLuas = 0;
                }
                row.getCell(5).value = parsedLuas;

                let parsedKapasitas = sarana.kapasitas;
                if (typeof parsedKapasitas === 'string') {
                    const cleanKapasitas = parsedKapasitas.replace(/[^0-9]/g, '');
                    parsedKapasitas = cleanKapasitas ? parseInt(cleanKapasitas, 10) : 0;
                } else if (typeof parsedKapasitas !== 'number') {
                    parsedKapasitas = 0;
                }
                row.getCell(6).value = parsedKapasitas;
                row.getCell(7).value = sarana.kondisi;

                row.eachCell((cell) => {
                    cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } };
                    cell.alignment = { vertical: 'middle' };
                });
                row.commit();
                saranaRowIdx++;
            });
        }

        await workbook.xlsx.writeFile(outputPath);
        console.log(`[SUKSES] Data Kriteria 4 & 5 berhasil diekspor ke: ${outputPath}`);
    }
}