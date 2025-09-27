import multer from "multer";
import { Router } from "express";
import { getNamasteData, getNamasteDataByCode, getNamasteDataByName, uploadFile } from "../controller/NamasteController.js";
const router = Router(); 

const upload = multer({dest: "backend/uploads/"})

router.post("/namaste/upload", upload.single("file"), uploadFile); 
router.get('/get_namaste_data/:code', getNamasteDataByCode); 
router.get('/get_namaste_data/:name', getNamasteDataByName); 
router.get('/namaste/search', getNamasteData);

export default router; 