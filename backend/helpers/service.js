import axios from 'axios'; 
import https from 'https';
import prisma from '../db/dbconfig.js';
import { title } from 'process';
import Fuse from 'fuse.js';
import { searchAndStoreIcdMMsItems } from '../controller/IcdController.js';

const agent = new https.Agent({ rejectUnauthorized: false });

// get the token from the icd-11 api for authentication
export const getToken = async(client_id, client_secret, tokenEndpoint) => {
    const payload = new URLSearchParams({
        client_id, 
        client_secret, 
        scope: "icdapi_access", 
        grant_type: "client_credentials"
    }); 

    const res = await axios.post(tokenEndpoint, payload.toString(), {
        headers: {"Content-Type": "application/x-www-form-urlencoded"}
    })

    return res.data.access_token; 
}

// search for the disease/disorder
export const searchEntity = async(name, token) => {
    const url = `https://id.who.int/icd/entity/search?q=${encodeURIComponent(name)}`;
    const res = await axios.get(url, {
        headers: {
            Authorization: `Bearer ${token}`, 
            Accept: "application/json", 
            "Accept-Language": "en", 
            "API-Version": "v2"
        }, 
        httpsAgent: agent
    })

    return res.data.destinationEntities?.[0] || null; 
}


// fetch details from the MMS
export const fetchLinearizationsForMMS = async(entityId, token) => {
    const base = "https://id.who.int/icd/release/11/2025-01"; 
    const lin = 'mms'
    const url = `${base}/${lin}/${entityId}`;

    if(!url){
        res.status(400).json({message: 'url not found'})
    }

    try{
        const res = await axios.get(url, {
            headers: {
                Authorization: `Bearer ${token}`, 
                Accept: "application/json",
                "Accept-Language": "en",
                "API-Version": "v2"
            }, 
            httpAgent: agent
        }); 

        return res.data;
    }
    catch(e){
        console.error("Error in fetching data", e); 
    }
}

// the middleware for connecting the namaste and the icd-11 codes 
export const searchByEnglish = async(englishQuery) => {

    const namasteRows = await prisma.namasteCodes.findMany(); 

    const normalizedNamasteRows = namasteRows.map(n => ({
        ...n, 
        englishName: n.englishName ? n.englishName.toLowerCase().trim(): '', 
        sanskritName: n.sanskritName ? n.sanskritName.toLowerCase().trim(): ''
    })); 

    const namasteFuse = new Fuse(normalizedNamasteRows, {
        keys: ['englishName', "sanskritName"], 
        threshold: 0.3,
        ignoreLocation: true,
        isCaseSensitive: false
    }); 


    const namasteMatch = namasteFuse.search(englishQuery.toLowerCase().trim())?.[0]?.item; 

    if(!namasteMatch){
      return "No matching found";  
    }

    const icdRows = await prisma.indexTerms.findMany({
        include: {
            icdCode: true
        }
    });
    

    const normalizedIcdRows = icdRows.map(row => ({
        ...row, 
        value: row.value ? row.value.toLowerCase().trim(): "", 
        icdCode: row.icdCode ? {
            ...row.icdCode, 
            name: row.icdCode.name ? row.icdCode.name.toLowerCase().trim() : '', 
            title: row.icdCode.code || '', 
            code: row.icdCode.code || '', 
            type: row.icdCode.type || ''
        }
        : { name: '', title: '', code: '', type: '' }
    }));
    
    const icdFuse = new Fuse(normalizedIcdRows, {
        keys: ['value', 'icdCodes.name', 'icdCodes.title'], 
        threshold: 0.2, 
        ignoreLocation: true, 
        isCaseSensitive: false
    });


    const searchTerms = [];
    if (namasteMatch.englishName) searchTerms.push(namasteMatch.englishName);
    if (namasteMatch.sanskritName) searchTerms.push(namasteMatch.sanskritName);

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

    icdResults = icdResults.filter(
        (v, i, a) => a.findIndex(t => t.id === v.id) === i
    );


    return {
        query: englishQuery,
        namaste: namasteMatch,
        icd11: icdResults
    };   
}

// export const syncMappings = async(englishName) =>  {
//   const namasteRows = await prisma.namasteCodes.findMany(); 

//   const normalizedNamasteRows = namasteRows.map(n => ({
//       ...n, 
//       englishName: n.englishName ? n.englishName.toLowerCase().trim() : "", 
//       sanskritName: n.sanskritName ? n.sanskritName.toLowerCase().trim(): ""
//   }))

//   const namasteFuse = new Fuse(normalizedNamasteRows, {
//       keys: ["englishName"], 
//       threshold: 0.3, 
//       ignoreLocation: true,
//       isCaseSensitive: false
//   }); 

//   const namasteMatch = namasteFuse.search(englishName.toLowerCase().trim())?.[0]?.item; 

//   if(!namasteMatch){
//     return res.status(400).json({message: 'No matching namaste recored found'}); 
//   }

//   // 2️⃣ Fetch all ICD index terms (with icdCodes relation)
//   const icdRows = await prisma.indexTerms.findMany({
//     include: {
//       icdCode: true,
//     },
//   });
  
//   // Normalize ICD terms
//   const normalizedIcdRows = icdRows.map((row) => ({
//     ...row,
//     value: row.value ? row.value.toLowerCase().trim() : "",
//     icdCode: row.icdCode
//       ? {
//           ...row.icdCode,
//           name: row.icdCode.name ? row.icdCode.name.toLowerCase().trim() : "",
//           title: row.icdCode.title ? row.icdCode.title.toLowerCase().trim() : "",
//           code: row.icdCode.code || "",
//           type: row.icdCode.type || "",
//         }
//       : { name: "", title: "", code: "", type: "" },
//   }));
  
//   // Fuse search engine
//   const icdFuse = new Fuse(normalizedIcdRows, {
//     keys: ["value", "icdCode.name", "icdCode.title"],
//     threshold: 0.3,
//     ignoreLocation: true,
//     isCaseSensitive: false,
//   });
  
//   const searchTerms = [namasteMatch.englishName, namasteMatch.sanskritName].filter(Boolean);
//   let mmsCode = null;
//   let tm2Code = null;

//   for (const term of searchTerms) {
//     const matches = icdFuse.search(term);
//     for (const m of matches) {
//       const icd = m.item.icdCode;
//       if (icd.type === "MMS" && !mmsCode) mmsCode = icd;
//       if (icd.type === "TM2" && !tm2Code) tm2Code = icd;
//     }
//   }

//   // 5️⃣ Optionally store mapping in DB
//   const storeMapping = async (icd, type) => {
//     if (!icd) return;
//     await prisma.mapping.upsert({
//       where: {
//         icdCodeId_namasteCodeId: {
//           icdCodeId: icd.id,
//           namasteCodeId: namasteMatch.id,
//         },
//       },
//       update: {
//         icdCodeValue: icd.code,
//         icdType: type,
//         namasteCodeVal: namasteMatch.code,
//       },
//       create: {
//         icdCodeId: icd.id,
//         namasteCodeId: namasteMatch.id,
//         icdCodeValue: icd.code,
//         icdType: type,
//         namasteCodeVal: namasteMatch.code,
//       },
//     });
//   };

//   await storeMapping(mmsCode, "MMS");
//   await storeMapping(tm2Code, "TM2");

//   // 6️⃣ Return full result
//   return {
//     query: englishName,
//     namaste: {
//       code: namasteMatch.code,
//       englishName: namasteMatch.englishName,
//       sanskritName: namasteMatch.sanskritName,
//       synonyms: namasteMatch.synonyms || null,
//     },
//     mms: mmsCode ? { code: mmsCode.code, title: mmsCode.title } : null,
//     tm2: tm2Code ? { code: tm2Code.code, title: tm2Code.title } : null,
//   };  
// }

// utils/icdService.js

export const storeIcdMmsItem = async (Name, client_id, client_secret, tokenEndpoint) => {
  const token = await getToken(client_id, client_secret, tokenEndpoint);
  const entity = await searchEntity(Name, token);

  if (!entity) return null;

  const entityId = entity.id.split("/").pop();
  let detailsMMS = await fetchLinearizationsForMMS(entityId, token);

  // Check if TM2 → skip, else treat as MMS
  const typeMatch = detailsMMS.title?.["@value"].match(/\((.*?)\)/);
  const typeValue = typeMatch ? typeMatch[1] : "MMS";

  if (typeValue !== "TM2") {
    const createdMMsCode = await prisma.icdCodes.upsert({
      where: { code: detailsMMS.code },
      update: {
        name: Name,
        title: detailsMMS.title?.["@value"] || null,
        type: "MMS",
      },
      create: {
        name: Name,
        title: detailsMMS.title?.["@value"] || null,
        code: detailsMMS.code,
        type: "MMS",
      },
    });

    const icdCodeId = createdMMsCode.id;

    if (detailsMMS.indexTerm) {
      for (const item of detailsMMS.indexTerm) {
        const labelValue = item.label?.["@value"] || null;
        const labelLanguage = item.label?.["@language"] || "en";
        const foundationRef = item.foundationReference || null;

        if (labelValue) {
          await prisma.indexTerms.create({
            data: {
              language: labelLanguage,
              value: labelValue,
              foundationReference: foundationRef,
              icdCode: { connect: { id: icdCodeId } },
            },
          });
        }
      }
    }

    return {
      name: Name,
      code: detailsMMS.code || null,
      title: detailsMMS.title?.["@value"] || null,
      description: detailsMMS.indexTerm || null,
    };
  }

  return null; // It was TM2, not MMS
};


// sync the mms and tm2 code in one 
export const syncMappings = async(englishName, sanskritName, client_id, client_secret, tokenEndpoint) => {
  try{
    
    // Normalize input
    const inputQuery = englishName ? englishName.toLowerCase().trim() : sanskritName.toLowerCase().trim(); 

    // Fetch MMS records
    const mmsRows = await prisma.icdCodes.findMany({
      where: {
        type: "MMS"
      }, 
      include: {
        indexTerm: true
      }
    });
    
    if(!mmsRows){

      const fetched = await searchAndStoreIcdMMsItems(inputQuery, client_id, client_secret, tokenEndpoint); 
      if(fetched){
        mmsRows = await prisma.icdCodes.findMany({
          where: {
            type: "MMS"
          }, 
          include: {
            indexTerm: true
          }
        })
      }
    }

    //Fetch TM2 records 
    const tm2Rows = await prisma.icdCodes.findMany({
      where: {
        type: "TM2"
      }, 
      include: {
        indexTerm: true
      }
    }); 

    // Fuse search setup
    const fuseOptions = {
      keys: ["name", "title", "indexTems.value"], 
      threshold: 0.3, 
      ignoreLocation: true, 
      isCaseSensitive: false
    }

    const mmsFuse = new Fuse(mmsRows, fuseOptions) 
    const tm2Fuse = new Fuse(tm2Rows, fuseOptions)

    //search in MMS + TM2
    const mmsMatch = mmsFuse.search(inputQuery)?.[0]?.item || null; 
    const tm2Match = tm2Fuse.search(inputQuery)?.[0]?.item || null;


    // Build mapping response 
    const result = {
      query: inputQuery,
      mms: mmsMatch
        ? { code: mmsMatch.code, title: mmsMatch.title, source: "MMS" }
        : null,
      tm2: tm2Match
        ? { code: tm2Match.code, title: tm2Match.title, source: "TM2" }
        : null,
    };

    // Build DB insert object dynamically to skip nulls
    const dataToInsert = {
      englishName: englishName || "",
      sanskritName: sanskritName || "",
    };

    if (result.mms) {
      dataToInsert.mmsCode = result.mms.code;
      dataToInsert.mmsTitle = result.mms.title;
    }

    if (result.tm2) {
      dataToInsert.tm2Code = result.tm2.code;
      dataToInsert.tm2Title = result.tm2.title;
    }

    // Save mapping only if there’s at least one code
    if (result.mms && result.tm2) {
      await prisma.iCDMapping.create({ data: dataToInsert });
    }

    return result; 

  }
  catch(e){
    console.error("Error while sync mappings", e); 
  }
}

// fetches the child the with urls 
export const fetchEntityCode = async(id, token) => {
  const url = `https://id.who.int/icd/entity/${id}`


  const res = await axios.get(url, {
    headers: {
      Authorization: `Bearer ${token}`, 
      Accept: "application/json+foundation", 
      "Accept-Language": "en", 
      "API-Version": "v2"
    }, 
    httpAgent: agent
  });
    
  return res.data
}



