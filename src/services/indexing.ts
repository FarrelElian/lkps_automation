import { ChromaClient } from 'chromadb';

export class VectorStorageService {
    private chromaClient: ChromaClient;

    constructor() {
        // Menghubungkan client ke instance server lokal ChromaDB milikmu
        this.chromaClient = new ChromaClient({ path: "http://localhost:8000" }); 
    }

    /**
     * Menyimpan kumpulan chunk teks ke dalam ChromaDB
     */
    public async saveChunks(chunks: string[], collectionName: string): Promise<void> {
        const collection = await this.chromaClient.getOrCreateCollection({ name: collectionName });
        
        const ids = chunks.map((_, index) => `chunk_${index}`);
        const metadatas = chunks.map(() => ({ source: "document_upload" }));

        // Simpan data teks murni
        await collection.add({
            ids: ids,
            documents: chunks,
            metadatas: metadatas
        });
        console.log(`[SUKSES] Berhasil mengindeks ${chunks.length} chunks ke ChromaDB.`);
    }

    /**
     * Mencari potongan dokumen yang memiliki kemiripan semantik paling tinggi
     */
    public async searchRelevantChunks(query: string, collectionName: string, limit: number = 3): Promise<string[]> {
        // Solusi RPL untuk Bug #3730: Gunakan Type Casting 'as any' untuk menenangkan compiler TS
        // tanpa merusak fungsi runtime pemanggilan getCollection.
        const collection = await this.chromaClient.getCollection({ 
            name: collectionName,
            embeddingFunction: undefined as any
        });

        const results = await collection.query({
            queryTexts: [query],
            nResults: limit
        });

        if (results && results.documents && results.documents[0]) {
            return results.documents[0] as string[];
        }
        
        return [];
    }
}