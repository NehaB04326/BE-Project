import prisma from '../db/dbconfig.js';
import xlsx from 'node-xlsx'
import Fuse from 'fuse.js';
import fs from 'fs';
import path from 'path';
import { title } from 'process';
// upload the namaste file 
export const uploadFile = async(req, res) => {
    try{

        if(!req.file){
            return res.status(400).json({message: "csv file is required"})
        }

        const workSheets = xlsx.parse(req.file.path);
        const rows = workSheets[0].data; 

        let processed = 0;
        for(let i = 1; i<rows.length; i++){
            const row = rows[i]; 

            if(!row || row.length < 4){
                continue; 
            }

            const [Code, sanskrit_name, tamil_name, preferred_term] = row; 

            const codestr = String(Code).trim(); 

            const existing = await prisma.namasteCodes.findUnique({
                where: {
                    code: codestr
                }
            }); 

            if(existing) continue; 

            await prisma.namasteCodes.create({
                data:{
                    code: String(Code).trim(), 
                    sanskritName: String(sanskrit_name).trim(), 
                    englishName: String(preferred_term).trim(), 
                    synonyms: tamil_name ? String(tamil_name).trim() : null,
                }, 
            }); 

            processed++
        }

        return res.status(200).json({
            message: 'Namaste codes uploaded successfully', 
            recordsProcessed: processed, 
            status: "Completed"
        }); 

    }
    catch(e){
        return res.status(500).json({error: e.message, message: "Internal server Error"})
    }
}

// get the namaste data through namaste code; 
export const getNamasteDataByCode = async(req, res) => {
    const { code } = req.params;
    
    if(!code){
        return res.status(400).json({message: "namaste code not is required"})
    }

    try{
        const namasteData = await prisma.namasteCodes.findUnique({
            where: {
                code: code
            }
        })

        return res.status(200).json(namasteData, {message: 'namaste data found successfully!'})
    }
    catch(e){
        return res.status(500).json({error: e.message, message: "Internal server Error"})
    }
}

// get the namaste data through sanskrit name 
export const getNamasteDataByName = async(req, res) => {
    const { Name } = req.body;

    if(!Name){
        return res.status(400).json({message: 'sanskrit name is required to fill'})
    }

    try{

        const namasteData = await prisma.namasteCodes.findMany({
            where: {
                Name: Name
            }
        })
        
        return res.status(200).json(namasteData, {message: "namaste data found successfully!"})
    }
    catch(e){
        return res.status(500).json({error: e.message, message: 'Internal server Error'})
    }
}


function containsTerm(rawString, searchTerm) {
    if (!rawString || typeof rawString !== 'string' || !searchTerm || typeof searchTerm !== 'string') {
        return false;
    }

    const allTerms = rawString
        .split(/\s*\([a-z0-9]+\)\s*/) // Split by markers like (a), (b)
        .filter(Boolean)
        .map(s => s.trim().toLowerCase());

    const normalizedSearchTerm = searchTerm.trim().toLowerCase();
    return allTerms.includes(normalizedSearchTerm);
}

export const getNamasteData = async (req, res) => {
    const q = req.query.q;

    if (!q) return res.status(400).json({ message: 'Query not found!' });

    try {
        let namasteRows = [];
        try {
            namasteRows = await prisma.namasteCodes.findMany();
        } catch (dbErr) {
            // Database not ready or unseeded - continue to canonical fallback
        }

        const queryLower = q.toLowerCase().trim();

        // If DB has records, search DB
        if (namasteRows && namasteRows.length > 0) {
            const exactMatch = namasteRows.find(row =>
                containsTerm(row.code, queryLower) ||
                containsTerm(row.sanskritName, queryLower) ||
                containsTerm(row.englishName, queryLower) ||
                containsTerm(row.synonyms, queryLower)
            );

            if (exactMatch) {
                const finalSynonyms = exactMatch.synonyms
                    ? exactMatch.synonyms.split(/\s*\([a-z0-9]+\)\s*/).filter(Boolean).map(s => s.trim())
                    : [];

                return res.status(200).json({
                    message: 'Exact match found',
                    data: [{
                        code: exactMatch.code,
                        sanskritName: exactMatch.sanskritName,
                        englishName: exactMatch.englishName,
                        synonyms: finalSynonyms
                    }]
                });
            }

            const normalizedNamasteRows = namasteRows.map(row => ({
                ...row,
                code: row.code ? row.code.toLowerCase().trim() : '',
                sanskritName: row.sanskritName ? row.sanskritName.toLowerCase().trim() : '',
                englishName: row.englishName ? row.englishName.toLowerCase().trim() : '',
                synonyms: row.synonyms ? row.synonyms.split(/\s*\([a-z0-9]+\)\s*/).filter(Boolean).map(s => s.trim().toLowerCase()) : [],
            }));

            const namasteFuse = new Fuse(normalizedNamasteRows, {
                keys: ['code', 'sanskritName', 'englishName', 'synonyms'],
                threshold: 0.2,
                ignoreLocation: true,
                isCaseSensitive: false
            });

            const search = namasteFuse.search(queryLower);
            if (search && search.length > 0) {
                const searchArr = search.slice(0, 5).map(result => {
                    const el = result.item;
                    return {
                        code: el.code,
                        sanskritName: el.sanskritName,
                        englishName: el.englishName,
                        synonyms: el.synonyms
                    };
                });

                return res.status(200).json({
                    message: 'Data found successfully',
                    data: searchArr
                });
            }
        }

        // Canonical dataset fallback (using preprocessed canonical_namaste.json)
        const dataPath = path.resolve(process.cwd(), 'data', 'canonical_namaste.json');
        let fallbackRows = [];
        if (fs.existsSync(dataPath)) {
            fallbackRows = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
        }

        if (fallbackRows.length > 0) {
            // Exact match
            const exactCanonical = fallbackRows.find(row =>
                (row.code && row.code.toLowerCase().trim() === queryLower) ||
                (row.name && row.name.toLowerCase().trim() === queryLower) ||
                (row.english_name && row.english_name.toLowerCase().trim() === queryLower)
            );

            if (exactCanonical) {
                return res.status(200).json({
                    message: 'Exact match found',
                    data: [{
                        code: exactCanonical.code,
                        sanskritName: exactCanonical.name || exactCanonical.original_term,
                        englishName: exactCanonical.english_name || exactCanonical.name,
                        synonyms: Array.isArray(exactCanonical.synonyms) ? exactCanonical.synonyms.join(", ") : (exactCanonical.synonyms || "")
                    }]
                });
            }

            // Fuzzy match via Fuse
            const fuse = new Fuse(fallbackRows, {
                keys: ['code', 'name', 'english_name', 'original_term', 'vernacular', 'synonyms'],
                threshold: 0.35,
                ignoreLocation: true,
                isCaseSensitive: false
            });

            const search = fuse.search(queryLower);
            if (!search || search.length === 0) {
                return res.json({ message: 'Search not found', data: [] });
            }

            const searchArr = search.slice(0, 5).map(result => {
                const el = result.item;
                return {
                    code: el.code,
                    sanskritName: el.name || el.original_term,
                    englishName: el.english_name || el.name,
                    synonyms: Array.isArray(el.synonyms) ? el.synonyms.join(", ") : (el.synonyms || "")
                };
            });

            return res.status(200).json({
                message: 'Data found successfully',
                data: searchArr
            });
        }

        return res.json({ message: 'Search not found', data: [] });

    } catch (e) {
        return res.status(500).json({
            message: 'Internal server error',
            error: e.message
        });
    }
};
