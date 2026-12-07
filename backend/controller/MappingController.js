import prisma from "../db/dbconfig.js";
import dotenv from 'dotenv'; 
import xlsx from 'node-xlsx'; 
import axios from 'axios'; 

dotenv.config();

const API_BASE_URL = process.env.MODEL_API_URL || "http://127.0.0.1:8004";

// mapping for the namaste -> icd and icd->namaste
export const mapping = async(req, res) => {
    
    const query = req.query.q; 

    if(!query){
        return res.status(400).json({message: 'query not found!'})
    }

    try{
        const getData = await axios.get(`${API_BASE_URL}/search?q=${encodeURIComponent(query)}`)

        return res.status(200).json({
            message: 'Data found successfully!', 
            data: getData.data
        });
    }
    catch(e){
        return res.status(500).json({
            message: 'Internal server Error', 
            error: e.message            
        })
    }
}