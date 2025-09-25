import { useState } from 'react';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import Navbar from '@/components/Navbar';
import LoadingSpinner from '@/components/LoadingSpinner';
import { submitConsent, ConsentResponse } from '@/services/api';
import { Shield, User, CheckCircle, AlertCircle, FileText } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const Consent = () => {
  const [patientId, setPatientId] = useState('');
  const [consent, setConsent] = useState(false);
  const [dataProcessing, setDataProcessing] = useState(false);
  const [dataSharing, setDataSharing] = useState(false);
  const [research, setResearch] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<ConsentResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const handleSubmit = async () => {
    if (!patientId.trim()) {
      toast({
        title: "Patient ID Required",
        description: "Please enter a valid patient ID.",
        variant: "destructive",
      });
      return;
    }

    if (!consent) {
      toast({
        title: "Consent Required",
        description: "Please provide consent to continue.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setResult(null);

    try {
      const response = await submitConsent(patientId.trim(), consent);
      setResult(response);
      toast({
        title: "Consent Recorded",
        description: `Consent has been successfully recorded for patient ${patientId}`,
      });
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || 'Consent submission failed';
      setError(errorMessage);
      toast({
        title: "Submission Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setPatientId('');
    setConsent(false);
    setDataProcessing(false);
    setDataSharing(false);
    setResearch(false);
    setResult(null);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-4">
            Patient Consent Management
          </h1>
          <p className="text-lg text-muted-foreground">
            Manage patient consent for healthcare data processing and sharing
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Consent Form */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="w-5 h-5" />
                  Consent Form
                </CardTitle>
                <CardDescription>
                  Record patient consent for healthcare data operations
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Patient Information */}
                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium flex items-center gap-2 mb-2">
                      <User className="w-4 h-4" />
                      Patient ID
                    </label>
                    <Input
                      placeholder="Enter patient ID (e.g., PAT-001)"
                      value={patientId}
                      onChange={(e) => setPatientId(e.target.value)}
                      className="font-mono"
                    />
                  </div>
                </div>

                <Separator />

                {/* Consent Options */}
                <div className="space-y-4">
                  <h3 className="text-lg font-medium">Consent Permissions</h3>
                  
                  <div className="space-y-4">
                    <div className="flex items-start space-x-3">
                      <Checkbox
                        id="general-consent"
                        checked={consent}
                        onCheckedChange={(checked) => setConsent(checked as boolean)}
                      />
                      <div className="grid gap-1.5 leading-none">
                        <label
                          htmlFor="general-consent"
                          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                        >
                          General Healthcare Data Processing
                        </label>
                        <p className="text-xs text-muted-foreground">
                          I consent to the processing of my healthcare data for medical treatment and care coordination.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start space-x-3">
                      <Checkbox
                        id="data-processing"
                        checked={dataProcessing}
                        onCheckedChange={(checked) => setDataProcessing(checked as boolean)}
                      />
                      <div className="grid gap-1.5 leading-none">
                        <label
                          htmlFor="data-processing"
                          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                        >
                          Advanced Data Processing
                        </label>
                        <p className="text-xs text-muted-foreground">
                          I consent to advanced processing including AI-assisted diagnosis and treatment recommendations.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start space-x-3">
                      <Checkbox
                        id="data-sharing"
                        checked={dataSharing}
                        onCheckedChange={(checked) => setDataSharing(checked as boolean)}
                      />
                      <div className="grid gap-1.5 leading-none">
                        <label
                          htmlFor="data-sharing"
                          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                        >
                          Healthcare Provider Data Sharing
                        </label>
                        <p className="text-xs text-muted-foreground">
                          I consent to sharing my data with other healthcare providers involved in my care.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start space-x-3">
                      <Checkbox
                        id="research"
                        checked={research}
                        onCheckedChange={(checked) => setResearch(checked as boolean)}
                      />
                      <div className="grid gap-1.5 leading-none">
                        <label
                          htmlFor="research"
                          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                        >
                          Medical Research (Optional)
                        </label>
                        <p className="text-xs text-muted-foreground">
                          I consent to the use of my anonymized data for medical research purposes.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Action Buttons */}
                <div className="flex gap-4">
                  <Button
                    onClick={handleSubmit}
                    disabled={isSubmitting || !patientId.trim() || !consent}
                    className="flex-1"
                  >
                    {isSubmitting ? (
                      <>
                        <LoadingSpinner size="sm" className="mr-2" />
                        Recording Consent...
                      </>
                    ) : (
                      <>
                        <Shield className="w-4 h-4 mr-2" />
                        Record Consent
                      </>
                    )}
                  </Button>
                  <Button variant="outline" onClick={resetForm}>
                    Reset Form
                  </Button>
                </div>

                {/* Error Display */}
                {error && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      <strong>Consent Error:</strong> {error}
                    </AlertDescription>
                  </Alert>
                )}

                {/* Success Display */}
                {result && (
                  <Alert className="bg-success/10 border-success text-success">
                    <CheckCircle className="h-4 w-4" />
                    <AlertDescription>
                      <strong>Consent Recorded Successfully!</strong>
                      <div className="mt-2 space-y-1 text-sm">
                        <div>Patient ID: {result.patientId}</div>
                        <div>Status: {result.status}</div>
                        <div>Timestamp: {new Date(result.timestamp).toLocaleString()}</div>
                      </div>
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Information Panel */}
          <div className="space-y-6">
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <FileText className="w-5 h-5" />
                  Privacy Information
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div>
                  <h4 className="font-medium mb-2">Data Protection</h4>
                  <p className="text-muted-foreground">
                    Your healthcare data is protected by industry-standard encryption and 
                    complies with HIPAA regulations.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Consent Management</h4>
                  <p className="text-muted-foreground">
                    You can modify or withdraw your consent at any time by contacting 
                    your healthcare provider.
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Data Usage</h4>
                  <p className="text-muted-foreground">
                    Consented data will only be used for the specific purposes you have 
                    agreed to, ensuring your privacy is maintained.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="text-lg">Consent Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span>General Processing:</span>
                  <CheckCircle className={`w-4 h-4 ${consent ? 'text-success' : 'text-muted-foreground'}`} />
                </div>
                <div className="flex items-center justify-between">
                  <span>Advanced Processing:</span>
                  <CheckCircle className={`w-4 h-4 ${dataProcessing ? 'text-success' : 'text-muted-foreground'}`} />
                </div>
                <div className="flex items-center justify-between">
                  <span>Data Sharing:</span>
                  <CheckCircle className={`w-4 h-4 ${dataSharing ? 'text-success' : 'text-muted-foreground'}`} />
                </div>
                <div className="flex items-center justify-between">
                  <span>Research Participation:</span>
                  <CheckCircle className={`w-4 h-4 ${research ? 'text-success' : 'text-muted-foreground'}`} />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Consent;