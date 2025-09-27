import { Router } from "express";
import { mapping } from "../controller/MappingController.js";
const router = Router(); 


router.get(`/search/translate`, mapping); 

export default router; 