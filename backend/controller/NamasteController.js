import prisma from '../db/dbconfig.js';
import xlsx from 'node-xlsx'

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
