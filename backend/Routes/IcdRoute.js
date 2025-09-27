import { Router } from "express";
import { getBothData, getBothDataMMs, getDataByName, getDetialsCodeForDisorders, IcdData, searchAndStoreIcdItems, searchAndStoreIcdMMsItems} from "../controller/IcdController.js";
import { uptime } from "process";
const router = Router(); 


router.get('/health', function(req, res){
    return res.json({status: 'ok', uptime: uptime()})
});
router.post('/get_icd_tm2/:Name', searchAndStoreIcdItems); 
router.get('/icd/mapping/search', getBothData);
router.post('/get_icd_mms/:Name', searchAndStoreIcdMMsItems); 
router.post('/icd/sync', getBothDataMMs);
router.get('/icd/get_data/:title', getDataByName); 
router.post('/icd/get_icd_code/:code', getDetialsCodeForDisorders); 
router.get('/icd/search', IcdData); 

export default router;  

