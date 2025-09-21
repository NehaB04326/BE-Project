import { Router } from "express";
import { getBothData, searchAndStoreIcdItems, storeNamasteItems } from "../controller/IcdController.js";
const router = Router(); 


router.get('/test', function(req, res){
    res.send("hello world")
})
router.post('/get_icd/:sanskritName', searchAndStoreIcdItems); 
router.post('/store_namaste', storeNamasteItems); 
router.post('/get_both_data', getBothData);


export default router; 

