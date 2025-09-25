import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import Navbar from '@/components/Navbar';
import LoadingSpinner from '@/components/LoadingSpinner';
import { submitFHIRBundle } from '@/services/api';
import { FileText, Upload, CheckCircle, AlertCircle, Code } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const FHIRBundle = () => {
  const [bundleJson, setBundleJson] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const sampleBundle = {
    resourceType: "Bundle",
    id: "example-bundle",
    type: "collection",
    entry: [
      {
        resource: {
          resourceType: "Patient",
          id: "patient-001",
          name: [
            {
              family: "Doe",
              given: ["John"]
            }
          ],
          gender: "male",
          birthDate: "1990-01-01"
        }
      },
      {
        resource: {
          resourceType: "Condition",
          id: "condition-001",
          subject: {
            reference: "Patient/patient-001"
          },
          code: {
            coding: [
              {
                system: "http://namaste.gov.in",
                code: "NAM001",
                display: "Fever"
              }
            ]
          },
          clinicalStatus: {
            coding: [
              {
                system: "http://terminology.hl7.org/CodeSystem/condition-clinical",
                code: "active"
              }
            ]
          }
        }
      }
    ]
  };

  const handleSubmit = async () => {
    if (!bundleJson.trim()) {
      toast({
        title: "FHIR Bundle Required",
        description: "Please enter a FHIR Bundle JSON to submit.",
        variant: "destructive",
      });
      return;
    }

    try {
      JSON.parse(bundleJson);
    } catch (e) {
      toast({
        title: "Invalid JSON",
        description: "Please check your JSON syntax.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setResult(null);

    try {
      const bundle = JSON.parse(bundleJson);
      const response = await submitFHIRBundle(bundle);
      setResult(response);
      toast({
        title: "Bundle Submitted Successfully",
        description: "FHIR Bundle has been processed.",
      });
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || 'Submission failed';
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

  const loadSampleBundle = () => {
    setBundleJson(JSON.stringify(sampleBundle, null, 2));
    setResult(null);
    setError(null);
  };

  const validateJson = () => {
    try {
      const parsed = JSON.parse(bundleJson);
      if (parsed.resourceType !== 'Bundle') {
        toast({
          title: "Invalid Bundle",
          description: "Resource type must be 'Bundle'.",
          variant: "destructive",
        });
        return false;
      }
      toast({
        title: "Valid JSON",
        description: "FHIR Bundle structure is valid.",
      });
      return true;
    } catch (e) {
      toast({
        title: "Invalid JSON",
        description: "Please check your JSON syntax.",
        variant: "destructive",
      });
      return false;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-4">
            FHIR Bundle Processing
          </h1>
          <p className="text-lg text-muted-foreground">
            Submit and validate FHIR bundles for healthcare data interoperability
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Input Section */}
          <div className="space-y-6">
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  FHIR Bundle Input
                </CardTitle>
                <CardDescription>
                  Enter or paste your FHIR Bundle JSON
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Tabs defaultValue="editor" className="space-y-4">
                  <TabsList className="grid w-full grid-cols-2">
                    <TabsTrigger value="editor">JSON Editor</TabsTrigger>
                    <TabsTrigger value="sample">Sample Bundle</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="editor" className="space-y-4">
                    <Textarea
                      placeholder="Paste your FHIR Bundle JSON here..."
                      value={bundleJson}
                      onChange={(e) => setBundleJson(e.target.value)}
                      className="min-h-[400px] font-mono text-sm"
                    />
                    <div className="flex gap-2">
                      <Button variant="outline" onClick={validateJson} size="sm">
                        <Code className="w-4 h-4 mr-2" />
                        Validate JSON
                      </Button>
                      <Button variant="outline" onClick={loadSampleBundle} size="sm">
                        Load Sample
                      </Button>
                    </div>
                  </TabsContent>
                  
                  <TabsContent value="sample" className="space-y-4">
                    <div className="bg-muted rounded-lg p-4">
                      <h4 className="font-medium mb-2">Sample FHIR Bundle</h4>
                      <p className="text-sm text-muted-foreground mb-4">
                        This example shows a basic Bundle with Patient and Condition resources
                      </p>
                      <pre className="bg-background rounded p-3 text-xs overflow-auto max-h-60">
                        {JSON.stringify(sampleBundle, null, 2)}
                      </pre>
                      <Button onClick={loadSampleBundle} size="sm" className="mt-3">
                        Use This Sample
                      </Button>
                    </div>
                  </TabsContent>
                </Tabs>

                <Button
                  onClick={handleSubmit}
                  disabled={isSubmitting || !bundleJson.trim()}
                  size="lg"
                  className="w-full"
                >
                  {isSubmitting ? (
                    <>
                      <LoadingSpinner size="sm" className="mr-2" />
                      Processing Bundle...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 mr-2" />
                      Submit FHIR Bundle
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Results Section */}
          <div className="space-y-6">
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle>Processing Results</CardTitle>
                <CardDescription>
                  Response from FHIR Bundle submission
                </CardDescription>
              </CardHeader>
              <CardContent>
                {error && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>
                      <strong>Processing Error:</strong> {error}
                    </AlertDescription>
                  </Alert>
                )}

                {result && (
                  <div className="space-y-4">
                    <Alert className="bg-success/10 border-success text-success">
                      <CheckCircle className="h-4 w-4" />
                      <AlertDescription>
                        <strong>Bundle Processed Successfully!</strong>
                      </AlertDescription>
                    </Alert>

                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">Status:</span>
                        <Badge variant="outline" className="bg-success/10 text-success">
                          {result.status || 'Processed'}
                        </Badge>
                      </div>
                      
                      {result.id && (
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">Bundle ID:</span>
                          <Badge variant="outline" className="font-mono">
                            {result.id}
                          </Badge>
                        </div>
                      )}
                      
                      {result.resourcesProcessed && (
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">Resources Processed:</span>
                          <Badge variant="outline">
                            {result.resourcesProcessed}
                          </Badge>
                        </div>
                      )}

                      {result.message && (
                        <div className="bg-muted rounded-lg p-3">
                          <h4 className="font-medium text-sm mb-1">Message:</h4>
                          <p className="text-sm text-muted-foreground">{result.message}</p>
                        </div>
                      )}

                      {result.details && (
                        <div className="bg-muted rounded-lg p-3">
                          <h4 className="font-medium text-sm mb-2">Response Details:</h4>
                          <pre className="text-xs bg-background rounded p-2 overflow-auto max-h-40">
                            {JSON.stringify(result.details, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {!result && !error && !isSubmitting && (
                  <div className="text-center py-8">
                    <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-muted-foreground mb-2">
                      No Results Yet
                    </h3>
                    <p className="text-muted-foreground">
                      Submit a FHIR Bundle to see processing results
                    </p>
                  </div>
                )}

                {isSubmitting && (
                  <div className="text-center py-8">
                    <LoadingSpinner size="lg" className="mb-4" />
                    <h3 className="text-lg font-medium mb-2">Processing Bundle...</h3>
                    <p className="text-muted-foreground">
                      Validating and processing your FHIR Bundle
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Information Card */}
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="text-lg">FHIR Bundle Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div>
                  <h4 className="font-medium mb-1">Supported Resources:</h4>
                  <p className="text-muted-foreground">
                    Patient, Condition, Observation, Medication, Encounter
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-1">Bundle Types:</h4>
                  <p className="text-muted-foreground">
                    Collection, Document, Transaction, Batch
                  </p>
                </div>
                <div>
                  <h4 className="font-medium mb-1">Validation:</h4>
                  <p className="text-muted-foreground">
                    Validates against FHIR R4 specification
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FHIRBundle;