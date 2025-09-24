import prisma from "../db/dbconfig.js";
import dotenv from 'dotenv';
import xlsx from 'node-xlsx';   
import Fuse from "fuse.js";
import { fetchLinearizationsForMMS, getToken, searchByEnglish, searchEntity, syncMappings } from "../helpers/service.js";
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

// get the complete coding data mms, tm2 and namaste
export const getBothDataMMs = async(req, res) => {
    try{
        const { englishName, sanskritName }  = req.body;

        const newData = await syncMappings(englishName, sanskritName);
        return res.status(200).json(newData);
    }
    catch(e){
        return res.status(500).json({error: e.message, message: "Internal server Error"})
    }
}



