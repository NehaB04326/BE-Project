import prisma from "../db/dbconfig.js";
import dotenv from 'dotenv';
import xlsx from 'node-xlsx';   
import Fuse from "fuse.js";
import { fetchEntityCode, fetchLinearizationsForMMS, getToken, searchEntity, syncMappings } from "../helpers/service.js";
import axios from "axios";
import fs from "fs";
import path from "path";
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
export const getBothData = async (req, res) => {
    try {
        const query = req.query.q;
        if (!query) return res.status(400).json({ message: 'Query not found!' });

        const queryLower = query.toLowerCase().trim();

        // 1. Fetch all Namaste and ICD rows
        const namasteRows = await prisma.namasteCodes.findMany();
        const icdRows = await prisma.icdCodes.findMany({ include: { indexTerm: true } });

        // Normalize ICD rows for searching
        const normalizeIcdRows = icdRows.map(row => ({
            ...row,
            title: row.title ? row.title.toLowerCase().trim() : '',
            code: row.code ? row.code.toLowerCase().trim() : '',
            name: row.name ? row.name.toLowerCase().trim() : '',
            synonyms: row.synonyms ? row.synonyms.split(/\s*\([a-z0-9]+\)\s*/).filter(Boolean).map(s => s.trim().toLowerCase()) : [],
            indexTerms: row.indexTerm ? row.indexTerm.map(e => e.value.toLowerCase().trim()) : [],
        }));

        const findExactIcdMatch = (englishName, sanskritName) => {
            const englishLower = englishName?.toLowerCase().trim();
            const sanskritLower = sanskritName?.toLowerCase().trim();

            const match = normalizeIcdRows.find(row =>
                (row.title && row.title === englishLower) ||
                (row.name && row.name === englishLower) ||
                containsTerm(row.synonyms.join(' '), englishLower) ||
                containsTerm(row.synonyms.join(' '), sanskritLower) ||
                row.indexTerms.some(e => e === englishLower || e === sanskritLower)
            );

            if (match) match.similarity = 1; // exact match score
            return match;
        };

        const buildResponse = (namasteObj, icdObj) => {
            const synonyms = icdObj.synonyms ? icdObj.synonyms.slice(0, 5) : [];
            const indexTerms = icdObj.indexTerms ? icdObj.indexTerms.slice(0, 5) : [];

            return {
                namasteCode: namasteObj.code,
                namasteName: namasteObj.sanskritName,
                icdCode: icdObj.code,
                title: icdObj.title,
                type: icdObj.type,
                synonyms: [...synonyms, ...indexTerms].slice(0, 5),
                similarity: icdObj.similarity || null
            };
        };

        // 2. Exact match in Namaste
        const exactNamaste = namasteRows.find(row =>
            containsTerm(row.code, queryLower) ||
            containsTerm(row.sanskritName, queryLower) ||
            containsTerm(row.englishName, queryLower) ||
            containsTerm(row.synonyms, queryLower)
        );

        if (exactNamaste) {
            const icdExact = findExactIcdMatch(exactNamaste.englishName, exactNamaste.sanskritName);
            if (icdExact) {
                return res.status(200).json({
                    message: 'Exact match found',
                    data: [buildResponse(exactNamaste, icdExact)]
                });
            }

            // Fuzzy ICD search if exact not found
            const icdFuse = new Fuse(normalizeIcdRows, {
                keys: ['code', 'title', 'name', 'synonyms', 'indexTerms'],
                threshold: 0.3,
                ignoreLocation: true,
                isCaseSensitive: false
            });

            const fuzzySearch = icdFuse.search(queryLower).slice(0, 1); // first result only
            if (fuzzySearch.length > 0) {
                const icdObj = fuzzySearch[0].item;
                icdObj.similarity = fuzzySearch[0].score ? 1 - fuzzySearch[0].score : null;
                return res.status(200).json({
                    message: 'ICD fuzzy match applied',
                    data: [buildResponse(exactNamaste, icdObj)]
                });
            }

            return res.status(404).json({ message: 'ICD mapping not found for Namaste exact match' });
        }

        // 3. No exact Namaste match → fuzzy search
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

        const namasteFuzzy = namasteFuse.search(queryLower).slice(0, 5);

        const resultData = [];
        for (const r of namasteFuzzy) {
            const namasteObj = r.item;

            let icdExact = findExactIcdMatch(namasteObj.englishName, namasteObj.sanskritName);
            if (!icdExact) {
                // Fuzzy ICD search
                const icdFuse = new Fuse(normalizeIcdRows, {
                    keys: ['code', 'title', 'name', 'synonyms', 'indexTerms'],
                    threshold: 0.3,
                    ignoreLocation: true,
                    isCaseSensitive: false
                });

                const fuzzySearch = icdFuse.search(queryLower).slice(0, 1);
                if (fuzzySearch.length > 0) {
                    icdExact = fuzzySearch[0].item;
                    icdExact.similarity = fuzzySearch[0].score ? 1 - fuzzySearch[0].score : null;
                }
            } else {
                icdExact.similarity = 1;
            }

            if (icdExact) {
                resultData.push(buildResponse(namasteObj, icdExact));
            }
        }

        // console.log(resultData)

        if (resultData.length === 0) {
            return res.status(404).json({ message: 'No matching Namaste or ICD data found' });
        }

        return res.status(200).json({
            message: 'Data found successfully',
            data: resultData
        });

    } catch (e) {
        return res.status(500).json({ error: e.message, message: 'Internal server error' });
    }
};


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

// // search for the icdCode from the database; 
// export const IcdData = async(req, res) => {
//     try{
//         const searchTerm = req.query.q;

//         if(!searchTerm){
//             res.status(400).json({message: 'search term not found!'})
//         }
        
//         const icdRows = await prisma.icdCodes.findMany({
//             include: {
//                 indexTerm: true
//             }
//         }); 

//         const normalizedIcdRows = icdRows.map(row => {
//             const synonymsRaw = row.synonyms || ""; 
//             const synonyms = synonymsRaw
//                 // turn markers like (a), (b), (c) into a separator
//                 .replace(/\s*\([a-z0-9]+\)\s*/g, '') 
//                 .split(/[;,|]/)               
//                 // also split on commas/semicolons if synonyms are separated
//                 .map(s => s.trim())          
//                 .filter(Boolean)             
//                 .map(s => s.toLowerCase());
            
//             const indexTerms = row.indexTerm ? row.indexTerm.map((e) => e.value.toLowerCase().trim()): []
//             return {
//                 ...row,
//                 title: row.title ? row.title.toLowerCase().trim() : "",
//                 code: row.code ? row.code.toLowerCase().trim() : "",
//                 name: row.name ? row.name.toLowerCase().trim() : "",
//                 indexTerms,
//                 synonyms,
//             }
//         })

//         console.log(normalizedIcdRows)

        

//         const queryLower = searchTerm.toLowerCase().trim(); 

//         console.log(queryLower)

//         // issue here for the title matching 
//         const exactMatch = normalizedIcdRows.find(
//             row =>
//                 row.code === queryLower ||
//                 row.title === queryLower ||
//                 row.name === queryLower ||
//                 row.indexTerms.includes(queryLower) ||
//                 row.synonyms.includes(queryLower)
//         );

//         console.log(exactMatch)
        
//         if(exactMatch){
//             return res.status(200).json({
//                 message: 'Exact match found',
//                 data: [{
//                   code: exactMatch?.code,
//                   title: exactMatch?.title,
//                   type: exactMatch?.type,
//                   synonyms: [...exactMatch.synonyms, ...exactMatch.indexTerms]
//                 }]
//             });
//         }

//         const icdFuse = new Fuse(normalizedIcdRows, {
//             keys: ['code', 'title', 'synonyms', 'name', 'indexTerms'], 
//             threshold: 0.3, 
//             ignoreLocation: true, 
//             isCaseSensitive: false
//         });

//         const search = icdFuse.search(queryLower);

//         if (!search || search.length === 0) {
//             return res.json({ message: "No matching found" });
//         }

//         const searchArr = search.slice(0, 5).map((result) => {
//             const element = result.item;
//             return {
//               code: element.code,
//               title: element.title,
//               type: element.type,
//               synonyms: [...element.synonyms, ...element.indexTerms],
//             };
//         });

//         res.status(200).json({
//             message: 'data found successfully', 
//             data: searchArr
//         }); 
//     }
//     catch(e){
//         res.status(500).json({
//             error: e.message, 
//             message: 'Internal server Error'
//         }); 
//     }
// }


function containsTerm(rawString, searchTerm) {
    // Return early for invalid inputs
    if (!rawString || typeof rawString !== 'string' || !searchTerm || typeof searchTerm !== 'string') {
      return false;
    }
  
    // 1. Parse the string into a clean array of all terms (lowercase)
    const allTerms = rawString
      .split(/\s*\([a-z0-9]+\)\s*/) // Split by markers like (a), (b), etc.
      .filter(Boolean) // Remove any empty strings
      .map(s => s.trim().toLowerCase()); // Clean and standardize each term
  
    // 2. Clean the search term and check if the array includes it
    const normalizedSearchTerm = searchTerm.trim().toLowerCase();
    return allTerms.includes(normalizedSearchTerm);
}export const IcdData = async (req, res) => {
    try {
      const searchTerm = req.query.q;
  
      if (!searchTerm) {
        return res.status(400).json({ message: 'Search term not found!' });
      }
  
      let icdRows = [];
      try {
        icdRows = await prisma.icdCodes.findMany({
          include: {
            indexTerm: true
          }
        });
      } catch (dbErr) {
        // Database unavailable or not seeded - continue to fallback
      }
  
      const queryLower = searchTerm.toLowerCase().trim();

      // If database is available and has rows, search database
      if (icdRows && icdRows.length > 0) {
        const exactMatch = icdRows.find(
          row =>
            (row.code && row.code.toLowerCase().trim() === queryLower) ||
            (row.title && row.title.toLowerCase().trim() === queryLower) ||
            (row.name && row.name.toLowerCase().trim() === queryLower) ||
            containsTerm(row.synonyms, queryLower) ||
            (row.indexTerm && row.indexTerm.some(e => e.value.toLowerCase().trim() === queryLower))
        );

        if (exactMatch) {
          const finalSynonyms = exactMatch.synonyms ? exactMatch.synonyms.split(/\s*\([a-z0-9]+\)\s*/).filter(Boolean).map(s => s.trim()) : [];
          const finalIndexTerms = exactMatch.indexTerm ? exactMatch.indexTerm.map(e => e.value) : [];
    
          return res.status(200).json({
            message: 'Exact match found',
            data: [{
              code: exactMatch.code,
              title: exactMatch.title || exactMatch.name,
              type: exactMatch.type || 'TM2',
              synonyms: [...finalSynonyms, ...finalIndexTerms]
            }]
          });
        }
      }

      // Canonical dataset fallback (using preprocessed canonical_icd11.json)
      const dataPath = path.resolve(process.cwd(), 'data', 'canonical_icd11.json');
      let fallbackRows = [];
      if (fs.existsSync(dataPath)) {
        fallbackRows = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
      }

      if (fallbackRows.length > 0) {
        // Check exact match first
        const exactCanonical = fallbackRows.find(row =>
          (row.code && row.code.toLowerCase().trim() === queryLower) ||
          (row.name && row.name.toLowerCase().trim() === queryLower)
        );

        if (exactCanonical) {
          const synList = exactCanonical.synonyms ? exactCanonical.synonyms.split(/\s*\([a-z0-9]+\)\s*/).filter(Boolean).map(s => s.trim()) : [];
          return res.status(200).json({
            message: 'Exact match found',
            data: [{
              code: exactCanonical.code,
              title: exactCanonical.name,
              type: 'TM2',
              synonyms: synList
            }]
          });
        }

        // Fuzzy match via Fuse
        const icdFuse = new Fuse(fallbackRows, {
          keys: ['code', 'name', 'synonyms', 'normalized_synonyms'],
          threshold: 0.35,
          ignoreLocation: true,
          isCaseSensitive: false
        });

        const search = icdFuse.search(queryLower);
        if (!search || search.length === 0) {
          return res.json({ message: "No matching found", data: [] });
        }

        const searchArr = search.slice(0, 5).map(result => {
          const el = result.item;
          const syns = el.synonyms ? el.synonyms.split(/\s*\([a-z0-9]+\)\s*/).filter(Boolean).map(s => s.trim()) : [];
          return {
            code: el.code,
            title: el.name,
            type: 'TM2',
            synonyms: syns
          };
        });

        return res.status(200).json({
          message: 'Data found successfully',
          data: searchArr
        });
      }

      return res.json({ message: "No matching found", data: [] });
    } catch (e) {
      return res.status(500).json({
        error: e.message,
        message: 'Internal server Error'
      });
    }
  };
  
  
  
  
  
  
  


