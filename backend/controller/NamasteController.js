import prisma from '../db/dbconfig.js';
import xlsx from 'node-xlsx'
import Fuse from 'fuse.js';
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
        const namasteRows = await prisma.namasteCodes.findMany();
        const queryLower = q.toLowerCase().trim();

        // Exact match using containsTerm for code, sanskritName, englishName, and synonyms
        const exactMatch = namasteRows.find(row =>
            containsTerm(row.code, queryLower) ||
            containsTerm(row.sanskritName, queryLower) ||
            containsTerm(row.englishName, queryLower) ||
            containsTerm(row.synonyms, queryLower)
        );

        if (exactMatch) {
            // Parse synonyms into clean array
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

        // Fuzzy search if no exact match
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

        if (!search || search.length === 0) {
            return res.json({ message: 'Search not found' });
        }

        const searchArr = search.slice(0, 5).map(result => {
            const element = result.item;
            return {
                code: element.code,
                sanskritName: element.sanskritName,
                englishName: element.englishName,
                synonyms: element.synonyms
            };
        });

        res.status(200).json({
            message: 'Data found successfully',
            data: searchArr
        });

    } catch (e) {
        res.status(500).json({
            message: 'Internal server error',
            error: e.message
        });
    }
};
