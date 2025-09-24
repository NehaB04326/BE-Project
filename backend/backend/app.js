import express from "express";
import dotenv from "dotenv";
import IcdRouter from '../backend/Routes/IcdRoute.js'

dotenv.config();

const app = express();
app.use(express.json());

app.use('/api', IcdRouter); 

app.listen(9001);