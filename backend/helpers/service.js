import axios from 'axios'; 
import https from 'https';
import prisma from '../db/dbconfig.js';
import { title } from 'process';
import Fuse from 'fuse.js';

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
        keys: ['englishName'], 
        threshold: 0.3,
        ignoreLocation: true,
        isCaseSensitive: false
    }); 

    const namasteMatch = namasteFuse.search(englishQuery.toLowerCase().trim())?.[0]?.item; 
    if(!namasteMatch){
        return res.status(400).json({message: 'No matching namaste record found'}); 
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
        keys: ['value', 'icdCode.name', 'icdCode.title'], 
        threshold: 0.3, 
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

export const syncMMSandTm2 = async(Query, searchAndStoreIcdItems, searchAndStoreIcdMMsItems) => {
    try{

        
    }
    catch(e){
        console.error(e); 
    }
}




