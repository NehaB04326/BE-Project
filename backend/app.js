import express from "express";
import dotenv from "dotenv";
import IcdRouter from '../backend/Routes/IcdRoute.js'
import NamasteRouter from '../backend/Routes/NamasteRoute.js'
import MappingRouter from '../backend/Routes/mappingRoute.js'
import FhirRouter from '../backend/Routes/FhirRoute.js'
import cors from 'cors'

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors()); 

app.use('/api', IcdRouter); 
app.use('/api', NamasteRouter);
app.use('/api', MappingRouter);  
app.use('/api', FhirRouter)

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => {
    console.log(`Backend server is running on port ${PORT}`);
});