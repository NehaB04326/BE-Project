import { Router } from "express";
import { fhirBundles } from "../controller/FhirBundle.js";
const router = Router(); 

router.post('/fhir/Bundle', fhirBundles)

export default router; 