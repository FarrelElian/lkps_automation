import { z } from 'zod';

export const DosenSchema = z.object({
    program_studi: z.string().optional().describe("Nama Program Studi asal data"),
    nama: z.string().describe("Nama lengkap dosen beserta gelar akademik"),
    nidn: z.string().describe("Nomor Induk Dosen Nasional (10 digit angka)"),
    pendidikan_tertinggi: z.string().describe("Pendidikan terakhir, wajib S2 atau S3"),
    jabatan_fungsional: z.string().describe("Jabatan fungsional resmi (Asisten Ahli, Lektor, Lektor Kepala, Guru Besar)"),
    bidang_keahlian: z.string().describe("Bidang keahlian spesifik dosen sesuai ijazah")
});

export const ProfilDosenLKPS_Schema = z.object({
    daftar_dosen: z.array(DosenSchema).describe("Daftar seluruh dosen tetap yang ditemukan")
});

export const DanaSchema = z.object({
    program_studi: z.string().optional().describe("Nama Program Studi asal data"),
    alokasi_kegiatan: z.string().describe("Jenis alokasi kegiatan operasional (Pendidikan, Penelitian, PkM, atau Investasi SDM/Sarpras)"),
    sumber_dana: z.string().describe("Sumber dana (UPPS/Mandiri, Dalam Negeri, atau Luar Negeri)"),
    total_dana: z.number().or(z.string()).describe("Total dana dalam Rupiah (murni angka tanpa simbol RP atau format desimal)")
});

export const DanaOperasionalLKPS_Schema = z.object({
    dana_operasional: z.array(DanaSchema).describe("Daftar rincian penggunaan dana operasional")
});

export const PrasaranaSchema = z.object({
    program_studi: z.string().optional().describe("Nama Program Studi asal data"),
    jenis_ruang: z.string().describe("Nama ruang atau jenis ruang pembelajaran/laboratorium"),
    luas: z.number().or(z.string()).describe("Luas ruangan dalam meter persegi (m2)"),
    kapasitas: z.number().or(z.string()).describe("Kapasitas daya tampung ruangan"),
    kondisi: z.string().describe("Kondisi ruangan (Sangat Baik / Baik / Cukup / Rusak)")
});

export const PrasaranaPembelajaranLKPS_Schema = z.object({
    prasarana_pembelajaran: z.array(PrasaranaSchema).describe("Daftar sarana prasarana ruang kelas dan laboratorium")
});
