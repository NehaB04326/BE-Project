    import prisma from "../db/dbconfig.js";
    import axios from "axios";
    import dotenv from 'dotenv';
    import https from 'https';
    import xlsx from 'node-xlsx';   
    import Fuse from "fuse.js";

    dotenv.config();

    // env credentials 
    const tokenEndpoint = process.env.ICD_TOKEN_URL
    const client_id = process.env.ICD_CLIENT_ID
    const client_secret = process.env.ICD_CLIENT_SECRET
    const agent = new https.Agent({ rejectUnauthorized: false });


    // get the token from the icd-11 api for authentication
    export const getToken = async() => {
        const payload = new URLSearchParams({
            client_id,
            client_secret,
            scope: "icdapi_access",
            grant_type: "client_credentials"
        });
        
        const Res = await axios.post(tokenEndpoint, payload.toString(), {
            headers: { "Content-Type": "application/x-www-form-urlencoded" }
        });
        
        return Res.data.access_token;
    }

    // search for the disease/disorder
    export const searchEntity = async(name, token) => {
        const url = `http://id.who.int/icd/entity/search?q=${encodeURIComponent(name)}`;

        const Res = await axios.get(url, {
            headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            "Accept-Language": "en",
            "API-Version": "v2"
            },
            httpsAgent: agent
        });


        return Res.data.destinationEntities?.[0] || null;
    }

    // fetch details from the MMS 
    export const fetchLinearizationsForMMS = async(entityId, token) => {
        const base = "http://id.who.int/icd/release/11/2025-01";
        const lin = 'mms'

        const url = `${base}/${lin}/${entityId}`;

        if(!url){
            res.status(400).json({message: "url not found"})
        }

        try {
            const Res = await axios.get(url, {
                headers: {
                    Authorization: `Bearer ${token}`,
                    Accept: "application/json",
                    "Accept-Language": "en",
                    "API-Version": "v2"
                },
                httpsAgent: agent
            });

            return Res.data

        } catch (err) {
            res.status(500).json({error: err.message, message: "Internal server Error"})
        }
    }

    // search the name in the icd-11 
    export const searchAndStoreIcdItems = async(req, res) => {
        const { sanskritName } = req.params;
        
        if(!sanskritName){
            res.status(400).json({message: "sanskrit name not found"})
        }

        try{
            const token = await getToken();
            const entity = await searchEntity(sanskritName, token);
            
            if(!entity){
                res.status(400).json({message: "No ICD-11 entity found"})
            }

            const entityId = entity.id.split("/").pop(); 

            let detailsMMS = await fetchLinearizationsForMMS(entityId, token); 

            
            let MMSResponse = {
                name: sanskritName, 
                code: detailsMMS.code || null, 
                title: detailsMMS.title?.["@value"] || null, 
                description: detailsMMS.indexTerm || null
            }


            if (detailsMMS && detailsMMS.indexTerm) {

                // Extract type from title
                const typeMatch = detailsMMS.title?.["@value"].match(/\((.*?)\)/); 
                const typeValue = typeMatch ? typeMatch[1] : null; 
            
                // Create or upsert ICD code (only once per code)
                const createdIcdCode = await prisma.icdCodes.upsert({
                    where: { code: detailsMMS.code },
                    update: {
                        name: sanskritName,
                        title: detailsMMS.title?.["@value"] || null,
                        type: typeValue
                    },
                    create: {
                        name: sanskritName,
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
            

            res.status(200).json(MMSResponse,{message: "icd-11 details stored successfully"})
        }
        catch(e){
            res.status(500).json({error: e.message, message: "Internal server Error"}); 
        }
    }

    export const importNamasteData = async(filePath) => {
        try{
            const workSheets = xlsx.parse(filePath);
            const rows = workSheets[0].data; 
            
            for (let i = 1; i < rows.length; i++) {
                const row = rows[i];
                
                if (!row || row.length < 5) continue;

                const [Code, sanskrit_name, tamil_name, preferred_term] = row;

                await prisma.namasteCodes.create({
                    data: {
                        code: String(Code).trim(),
                        sanskritName: String(sanskrit_name).trim(),
                        englishName: String(preferred_term).trim(),
                        synonyms: tamil_name ? String(tamil_name).trim() : null, // Tamil stored as synonyms
                    },
                });
            }

            console.log("✅ Data imported successfully with node-xlsx!");
        }
        catch(e){
            console.error("Error importing data:", e); 
        }
    }


    export const storeNamasteItems = async(req, res) => {
        try{
            await importNamasteData("../backend/NATIONAL SIDDHA MORBIDITY CODES (2).xls");

            res.status(200).json("added namaste data"); 
        }
        catch(e){
            res.status(500).json({error: e.message, message: "Internal server Error"})
        }
    }


    // export const searchByEnglish = async (englishQuery) => {
    //     // 1️⃣ Fetch all Namaste records
    //     const namasteRows = await prisma.namasteCodes.findMany();
    
    //     const namasteFuse = new Fuse(namasteRows, {
    //         keys: ['englishName'], // adjust column name if needed
    //         threshold: 0.3,
    //         ignoreLocation: true,
    //         isCaseSensitive: false
    //     });
    
    //     const namasteMatch = namasteFuse.search(englishQuery)?.[0]?.item;
    
    //     if (!namasteMatch) {
    //         return {
    //             query: englishQuery,
    //             namaste: null,
    //             icd11: [],
    //             message: 'No matching Namaste record found.'
    //         };
    //     }
    
    //     // 2️⃣ Fetch all indexTerms including their ICD code
    //     const icdRows = await prisma.indexTerms.findMany({
    //         include: { icdCode: true } // include linked ICD code
    //     });

    //     // console.log(icdRows); 
    
    //     // Ensure icdRows is always an array
    //     const validIcdRows = Array.isArray(icdRows) ? icdRows : [];
    
    //     // 3️⃣ Prepare Fuse for fuzzy search
    //     const icdFuse = new Fuse(validIcdRows, {
    //         keys: ['value', 'icdCode.name', 'icdCode.title'],
    //         threshold: 0.4,
    //         ignoreLocation: true,
    //         isCaseSensitive: false
    //     });

    //     console.log(icdFuse.search(namasteMatch.sanskritName))
    
    //     // 4️⃣ Build search terms from Namaste
    //     const searchTerms = [];
    //     if (namasteMatch.englishName) searchTerms.push(namasteMatch.englishName);
    //     if (namasteMatch.sanskritName) searchTerms.push(namasteMatch.sanskritName);
        
    //     // 5️⃣ Run fuzzy search for each term and combine results
    //     let icdResults = [];
    //     for (const term of searchTerms) {
    //         if (!term) continue; // skip empty or undefined terms
    //         const results = icdFuse.search(term).map(r => ({
    //             id: r.item.id,
    //             value: r.item.value,
    //             language: r.item.language || 'en',
    //             foundationReference: r.item.foundationReference || null,
    //             icdCode: r.item.icdCode
    //                 ? {
    //                       id: r.item.icdCode.id,
    //                       name: r.item.icdCode.name,
    //                       title: r.item.icdCode.title,
    //                       code: r.item.icdCode.code,
    //                       type: r.item.icdCode.type
    //                   }
    //                 : null
    //         }));

    //         icdResults = [...icdResults, ...results];
    //     }
    
    //     // 6️⃣ Remove duplicates by indexTerm id
    //     icdResults = icdResults.filter(
    //         (v, i, a) => a.findIndex(t => t.id === v.id) === i
    //     );
    
    //     // 7️⃣ Return final structured response
    //     return {
    //         query: englishQuery,
    //         namaste: namasteMatch,
    //         icd11: icdResults
    //     };
    // };


    export const searchByEnglish = async (englishQuery) => {
        // 1️⃣ Fetch all Namaste records
        const namasteRows = await prisma.namasteCodes.findMany();

        // Normalize Namaste names for Fuse
        const normalizedNamasteRows = namasteRows.map(n => ({
            ...n,
            englishName: n.englishName ? n.englishName.toLowerCase().trim() : '',
            sanskritName: n.sanskritName ? n.sanskritName.toLowerCase().trim() : ''
        }));

        const namasteFuse = new Fuse(normalizedNamasteRows, {
            keys: ['englishName'],
            threshold: 0.3,
            ignoreLocation: true,
            isCaseSensitive: false
        });

        const namasteMatch = namasteFuse.search(englishQuery.toLowerCase().trim())?.[0]?.item;

        if (!namasteMatch) {
            return {
                query: englishQuery,
                namaste: null,
                icd11: [],
                message: 'No matching Namaste record found.'
            };
        }

        // 2️⃣ Fetch all indexTerms including their ICD code
        const icdRows = await prisma.indexTerms.findMany({
            include: { icdCode: true }
        });

        const normalizedIcdRows = icdRows.map(row => ({
            ...row,
            value: row.value ? row.value.toLowerCase().trim() : '',
            icdCode: row.icdCode
                ? {
                    ...row.icdCode,
                    name: row.icdCode.name ? row.icdCode.name.toLowerCase().trim() : '',
                    title: row.icdCode.title ? row.icdCode.title.toLowerCase().trim() : '',
                    code: row.icdCode.code || '',
                    type: row.icdCode.type || ''
                }
                : { name: '', title: '', code: '', type: '' }
        }));

        // 3️⃣ Prepare Fuse for fuzzy search
        const icdFuse = new Fuse(normalizedIcdRows, {
            keys: ['value', 'icdCode.name', 'icdCode.title'],
            threshold: 0.6, // looser for partial matches
            ignoreLocation: true,
            isCaseSensitive: false
        });

        // 4️⃣ Build search terms from Namaste
        const searchTerms = [];
        if (namasteMatch.englishName) searchTerms.push(namasteMatch.englishName);
        if (namasteMatch.sanskritName) searchTerms.push(namasteMatch.sanskritName);

        // 5️⃣ Run fuzzy search for each term
        let icdResults = [];
        for (const term of searchTerms) {
            if (!term) continue;
            const results = icdFuse.search(term).map(r => ({
                id: r.item.id,
                value: r.item.value,
                language: r.item.language || 'en',
                foundationReference: r.item.foundationReference || null,
                icdCode: r.item.icdCode || null
            }));
            icdResults = [...icdResults, ...results];
        }

        // 6️⃣ Remove duplicates by indexTerm id
        icdResults = icdResults.filter(
            (v, i, a) => a.findIndex(t => t.id === v.id) === i
        );

        // 7️⃣ Return final structured response
        return {
            query: englishQuery,
            namaste: namasteMatch,
            icd11: icdResults
        };
    };


    export const getBothData = async(req, res) => {
        try{
            const { data } = req.body; 
            const newdata = await searchByEnglish(data)
            
            res.status(200).json(newdata);
        }
        catch(e){
            res.status(500).json({error: e.message, message: "Internal server Error"}); 
        }
    }




