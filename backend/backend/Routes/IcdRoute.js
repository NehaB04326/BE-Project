import { Router } from "express";
import { getBothData, getBothDataMMs, searchAndStoreIcdItems, searchAndStoreIcdMMsItems } from "../controller/IcdController.js";
import { uptime } from "process";
const router = Router(); 


router.get('/health', function(req, res){
    return res.json({status: 'ok', uptime: uptime()})
});
router.post('/get_icd_tm2/:Name', searchAndStoreIcdItems); 
router.post('/get_both_data', getBothData);
router.post('/get_icd_mms/:Name', searchAndStoreIcdMMsItems); 
router.post('/icd/sync', getBothDataMMs);

export default router; 

