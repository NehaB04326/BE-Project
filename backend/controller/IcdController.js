import prisma from "../db/dbconfig.js";
import dotenv from 'dotenv';
import xlsx from 'node-xlsx';   
import Fuse from "fuse.js";
import { fetchEntityCode, fetchLinearizationsForMMS, getToken, searchByEnglish, searchEntity, syncMappings } from "../helpers/service.js";
import { title } from "process";
dotenv.config();


// env credentials 
const tokenEndpoint = process.env.ICD_TOKEN_URL
const client_id = process.env.ICD_CLIENT_ID
const client_secret = process.env.ICD_CLIENT_SECRET

// search the name in the icd-11 tm2 module  
export const searchAndStoreIcdItems = async(req, res) => {
    const { Name } = req.params;
    
    if(!Name){
        return res.status(400).json({message: "sanskrit name not found"})
    }
    
    try{
        const token = await getToken(client_id, client_secret, tokenEndpoint);
        const entity = await searchEntity(Name, token);
        
        if(!entity){
            return res.status(400).json({message: "No ICD-11 entity found"})
        }
        const entityId = entity.id.split("/").pop(); 
        let detailsMMS = await fetchLinearizationsForMMS(entityId, token); 

        const typeMatch = detailsMMS.title?.["@value"].match(/\((.*?)\)/); 
        const typeValue = typeMatch ? typeMatch[1] : null; 
        
        if(typeValue === 'TM2'){
            let MMSResponse = {
                name: Name, 
                code: detailsMMS.code || null, 
                title: detailsMMS.title?.["@value"] || null, 
                description: detailsMMS.indexTerm || null
            }
            if (detailsMMS && detailsMMS.indexTerm) {
                // Create or upsert ICD code (only once per code)
                const createdIcdCode = await prisma.icdCodes.upsert({
                    where: { code: detailsMMS.code },
                    update: {
                        name: Name,
                        title: detailsMMS.title?.["@value"] || null,
                        type: typeValue
                    },
                    create: {
                        name: Name,
                        title: detailsMMS.title?.["@value"] || null,
                        code: detailsMMS.code,
                        type: typeValue
                    }
                });
            
                const icdCodeId = createdIcdCode.id;
            
                // Loop through each indexTerm and store individually
                for (const item of detailsMMS.indexTerm) {
                    const labelValue = item.label?.["@value"] || null;
                    const foundationRef = item.foundationReference || null;
                    const labelLanguage = item.label?.["@language"] || "en"; // default to 'en' if missing
            
                    // Only store if there is a value
                    if (labelValue) {
                        await prisma.indexTerms.create({
                            data: {
                                language: labelLanguage,
                                value: labelValue,
                                foundationReference: foundationRef,
                                icdCode: {
                                    connect: { id: icdCodeId }
                                }
                            }
                        });     
                    }
                }
            }
            return res.status(200).json(MMSResponse,{message: "icd-11 details stored successfully"})
        }
        return res.status(400).json({message: 'this is not the tm2 module'}); 
    }
    catch(e){
        return res.status(500).json({error: e.message, message: "Internal server Error"}); 
    }
}

// search the name in the icd-11 whole module 
export const searchAndStoreIcdMMsItems = async(req, res) => {

    const { Name } = req.params;
    
    if(!Name){
        return res.status(400).json({message: "Name is required to fill "})
    }

    try{
        const token = await getToken(client_id, client_secret, tokenEndpoint); 
        const entity = await searchEntity(Name, token); 

        if(!entity){
            return res.status(400).json({message: 'No icd-11 entity found for this'})
        }

        const entityId  = entity.id.split('/').pop(); 
        let detailsMMS = await fetchLinearizationsForMMS(entityId, token); 

        const typeMatch = detailsMMS.title?.["@value"].match(/\((.*?)\)/);
        const typeValue = typeMatch ? typeMatch[1] : null; 
        
        if(typeValue !== 'TM2'){

            let MMSResponse = {
                name: Name, 
                code: detailsMMS.code || null, 
                title: detailsMMS.title?.["@value"] || null, 
                description: detailsMMS.indexTerm || null
            }

            if(detailsMMS && detailsMMS.indexTerm) {

                const createdMMsCode = await prisma.icdCodes.upsert({
                    where: {
                        code: detailsMMS.code
                    }, 
                    update: {
                        name: Name, 
                        title: detailsMMS.title?.["@value"] || null, 
                        type: "MMS"
                    }, 
                    create: {
                        name: Name, 
                        title: detailsMMS.title?.["@value"] || null, 
                        code: detailsMMS.code, 
                        type: "MMS"
                    }
                }); 

                const icdCodeId = createdMMsCode.id; 

                for(const item of detailsMMS.indexTerm){
                    const labelValue  = item.label?.["@value"] || null;  
                    const labelLanguage = item.label?.["@language"] || "en"; 
                    const foundationRef = item.foundationReference || null; 
                    
                    if(labelValue){
                        await prisma.indexTerms.create({
                            data: {
                                language: labelLanguage, 
                                value: labelValue, 
                                foundationReference: foundationRef, 
                                icdCode: {
                                    connect: {
                                        id: icdCodeId
                                    }
                                }
                            }
                        }); 
                    }
                }
            }

            return res.status(200).json(MMSResponse, {message: 'this is the tm2 module not the mms module'}); 
        }
    }
    catch(e){
        return res.status(500).json({error: e.message, message: 'Internal server Error'}); 
    }
}

// get dual coding data
export const getBothData = async(req, res) => {
    try{
        const { data } = req.body; 
        const newdata = await searchByEnglish(data)
        
        return res.status(200).json(newdata);
    }
    catch(e){
        return res.status(500).json({error: e.message, message: "Internal server Error"}); 
    }
}

export const getDataByName = async(req, res) => {
    
    const { title } = req.params; 

    if(!title){
        return res.status(400).json({message: 'Name not found!'})
    }

    try{

        const icdData = await prisma.icdCodes.findFirst({
            where: {
                title: title
            }
        })

        return res.status(200).json(icdData, {message: 'data found successfully!'})

    }
    catch(e){
        return res.status(500).json({error: e.message, message: 'Internal server Error'}); 
    }
}

// get the complete coding data mms, tm2 and namaste
export const getBothDataMMs = async(req, res) => {
    try{
        const { data }  = req.body;

        if(!data){
            return res.status(400).json({message: 'data not found!'}); 
        }

        const getNamasteData = await prisma.namasteCodes.findFirst({
            where: {
                englishName: data
            }
        })

        const englishName = getNamasteData.englishName; 
        const sankritName = getNamasteData.sanskritName; 

        if(!englishName && !sankritName){
            return res.status(400).json({message: 'englishName and sanskritName not found'})
        }

        const newData = await syncMappings(englishName, sankritName);
        return res.status(200).json(newData, {message: 'mapping data found successfully!'});
    }
    catch(e){
        return res.status(500).json({error: e.message, message: "Internal server Error"})
    }
}

// loop on the disorder category for gettting details directly
export const getDetialsCodeForDisorders = async(req, res) => {
    
    const { code } = req.params;
    
    if(!code){
        return res.status(400).json({message: 'code not found!'})
    }

    try{
        const token = await getToken(client_id, client_secret, tokenEndpoint);

        const fetchData = await fetchEntityCode(code, token);        
        const newItems = fetchData?.child; 

        const items = []
        for(let i = 0; i<newItems.length; i++){
            const item = newItems[i].split("/").pop();
            
            const fetchData = await fetchLinearizationsForMMS(item, token);   
            if(!fetchData) continue;

            const typeMatch = fetchData.title?.["@value"].match(/\((.*?)\)/); 
            const typeValue = typeMatch ? typeMatch[1] : null; 
      
            if(typeValue === "TM2"){
                
                let MMSResponse = {
                    name: fetchData.title?.["@value"], 
                    code: fetchData.code || null, 
                    title: fetchData.title?.["@value"] || null, 
                    description: fetchData.indexTerm || null
                }
        
                items.push(MMSResponse);
        
                if(fetchData && fetchData.indexTerm){
                    const createdMMsCode = await prisma.icdCodes.upsert({
                    where: {
                        code: fetchData.code
                    }, 
                    update: {
                        name: fetchData.title?.["@value"], 
                        title: fetchData.title?.["@value"] || null, 
                        type: "TM2"
                    }, 
                    create: {
                        name: fetchData.title?.["@value"], 
                        title: fetchData.title?.["@value"] || null, 
                        code: fetchData.code, 
                        type: "TM2"
                    }
                    }); 
        
                    const icdCodeId = createdMMsCode.id; 
        
                    // 🔹 Collect all indexTerm data
                    const indexTermsData = fetchData.indexTerm
                    .map((item) => {
                        const labelValue = item.label?.["@value"] || null;
                        const labelLanguage = item.label?.["@language"] || "en";
                        const foundationRef = item.foundationReference || null;
        
                        if (!labelValue) return null;
        
                        return {
                        language: labelLanguage,
                        value: labelValue,
                        foundationReference: foundationRef,
                        icdCodeId: icdCodeId, // 🔹 direct FK instead of connect
                        };
                    })
                    .filter(Boolean);
        
                    // 🔹 Insert all at once, skip duplicates
                    if (indexTermsData.length > 0) {
                        await prisma.indexTerms.createMany({
                            data: indexTermsData,
                            skipDuplicates: true,
                        });
                    }  
                }
            }
        }

        return res.status(200).json(items, {message: 'details has been stored successfully!'})
    }
    catch(e){
        return res.status(500).json({error: e.message, message: 'Internal server Error'})
    }
}

// search for the icdCode from the database; 
export const IcdData = async(req, res) => {
    try{
        const searchTerm = req.query.q;

        if(!searchTerm){
            res.status(400).json({message: 'search term not found!'})
        }
        
        const icdRows = await prisma.icdCodes.findMany({
            include: {
                indexTerm: true
            }
        }); 

        // const normalizedIcdRows = icdRows.map(row => ({
        //     ...row, 
        //     value: row.value ? row.value.toLowerCase().trim(): "", 
        //     icdCode: row.icdCode ? {
        //         ...row.icdCode, 
        //         name: row.icdCode.name ? row.icdCode.name.toLowerCase().trim() : '', 
        //         title: row.icdCode.code || '', 
        //         code: row.icdCode.code || '', 
        //         type: row.icdCode.type || ''
        //     }
        //     : { name: '', title: '', code: '', type: '' }
        // }));

        const normalizedIcdRows = icdRows.map(row => ({
            ...row, 
            title: row.title ? row.title.toLowerCase().trim() : "", 
            code: row.code ? row.code : ''
        }))
        
        const icdFuse = new Fuse(normalizedIcdRows, {
            keys: ['code', 'title'], 
            threshold: 0.6, 
            ignoreLocation: true, 
            isCaseSensitive: false
        });

        const search = icdFuse.search(searchTerm.toLowerCase().trim());

        let searchArr = []
        
        for(let i = 0; i<search.length; i++){
            // searchArr.push(search?.[i]?.item);
            let element = search?.[i]?.item;

            let searchObj = {
                code: element?.code, 
                title: element?.title, 
                type: element?.type, 
                synonyms: element?.indexTerm?.map(e => e.value) 
            }; 

            searchArr.push(searchObj)
        }

        // console.log(searchArr)
        

        if(!search){
            return res.json({message: "No matching found"}); 
        } 

        res.status(200).json({
            message: 'data found successfully', 
            data: searchArr
        }); 
    }
    catch(e){
        res.status(500).json({
            error: e.message, 
            message: 'Internal server Error'
        }); 
    }
}


