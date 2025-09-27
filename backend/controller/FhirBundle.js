let fhirBundle = []; 

export const fhirBundles = async(req, res) => {
    try{

        const bundle = req.body; 

        if (!bundle || bundle.resourceType !== 'Bundle') {
            return res.status(400).json({ message: 'Invalid FHIR Bundle' });
        }

        // Add ID if not present
        if (!bundle.id) {
            bundle.id = `bundle-${Date.now()}`;
        }

        // Validate entries
        if (!Array.isArray(bundle.entry)) {
            return res.status(400).json({ message: 'FHIR Bundle must contain entry array' });
        }

        // Store in memory (or insert into DB)
        fhirBundle.push(bundle);

        return res.status(201).json({
            message: 'FHIR Bundle received successfully',
            bundleId: bundle.id,
            storedAt: new Date().toISOString(),
        });
    }
    catch(e){
        return res.status(500).json({error: e.message, message: 'Internal server Error'})
    }
}