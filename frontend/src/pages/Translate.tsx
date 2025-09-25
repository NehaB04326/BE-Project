import { useState } from 'react';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Navbar from '@/components/Navbar';
import LoadingSpinner from '@/components/LoadingSpinner';
import { translateCode, TranslationResult } from '@/services/api';
import { ArrowLeftRight, Code, AlertCircle, CheckCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const Translate = () => {
  const [namasteCode, setNamasteCode] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationResult, setTranslationResult] = useState<TranslationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();

  const handleTranslate = async () => {
    if (!namasteCode.trim()) {
      toast({
        title: "NAMASTE Code Required",
        description: "Please enter a NAMASTE code to translate.",
        variant: "destructive",
      });
      return;
    }

    setIsTranslating(true);
    setError(null);
    setTranslationResult(null);

    try {
      const result = await translateCode(namasteCode.trim());
      setTranslationResult(result);
      toast({
        title: "Translation Completed",
        description: `Found ${result.icdMappings?.length || 0} ICD-11 mappings`,
      });
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || 'Translation failed';
      setError(errorMessage);
      toast({
        title: "Translation Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsTranslating(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleTranslate();
    }
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'bg-success text-success-foreground';
    if (confidence >= 0.6) return 'bg-warning text-warning-foreground';
    return 'bg-destructive text-destructive-foreground';
  };

  const getConfidenceLabel = (confidence: number) => {
    if (confidence >= 0.8) return 'High Confidence';
    if (confidence >= 0.6) return 'Medium Confidence';
    return 'Low Confidence';
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-4">
            Code Translation
          </h1>
          <p className="text-lg text-muted-foreground">
            Translate NAMASTE codes to ICD-11 with confidence scoring and mapping details
          </p>
        </div>

        <div className="space-y-6">
          {/* Translation Input Card */}
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowLeftRight className="w-5 h-5" />
                NAMASTE to ICD-11 Translation
              </CardTitle>
              <CardDescription>
                Enter a NAMASTE code to find corresponding ICD-11 mappings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-4">
                <div className="flex-1">
                  <Input
                    placeholder="Enter NAMASTE code (e.g., NAM001)"
                    value={namasteCode}
                    onChange={(e) => setNamasteCode(e.target.value)}
                    onKeyPress={handleKeyPress}
                    className="font-mono"
                  />
                </div>
                <Button 
                  onClick={handleTranslate} 
                  disabled={isTranslating}
                  className="px-8"
                >
                  {isTranslating ? (
                    <LoadingSpinner size="sm" />
                  ) : (
                    <>
                      <ArrowLeftRight className="w-4 h-4 mr-2" />
                      Translate
                    </>
                  )}
                </Button>
              </div>

              <div className="bg-muted rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Code className="w-5 h-5 text-primary" />
                  <h3 className="font-medium">Translation Process</h3>
                </div>
                <p className="text-sm text-muted-foreground">
                  Our system uses advanced algorithms to map NAMASTE codes to ICD-11 equivalents 
                  with confidence scoring based on semantic similarity and clinical context.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Error Display */}
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Translation Error:</strong> {error}
              </AlertDescription>
            </Alert>
          )}

          {/* Loading State */}
          {isTranslating && (
            <Card className="shadow-card">
              <CardContent className="py-12">
                <div className="text-center">
                  <LoadingSpinner size="lg" className="mb-4" />
                  <h3 className="text-lg font-medium mb-2">Translating Code...</h3>
                  <p className="text-muted-foreground">
                    Analyzing NAMASTE code and finding ICD-11 mappings
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Translation Results */}
          {translationResult && (
            <div className="space-y-4">
              {/* Source Code */}
              <Card className="shadow-card">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-success" />
                    Source Code
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="bg-muted rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <Badge variant="outline" className="font-mono text-base px-3 py-1">
                          {translationResult.namasteCode}
                        </Badge>
                        <p className="text-sm text-muted-foreground mt-2">NAMASTE Code</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* ICD-11 Mappings */}
              <Card className="shadow-card">
                <CardHeader>
                  <CardTitle>ICD-11 Mappings ({translationResult.icdMappings?.length || 0} found)</CardTitle>
                  <CardDescription>
                    Corresponding ICD-11 codes with confidence scores
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {translationResult.icdMappings?.length > 0 ? (
                    <div className="space-y-4">
                      {translationResult.icdMappings.map((mapping, index) => (
                        <div 
                          key={index} 
                          className="border border-border rounded-lg p-4 hover:shadow-md transition-shadow"
                        >
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-2">
                                <Badge variant="outline" className="font-mono">
                                  {mapping.code}
                                </Badge>
                                <Badge 
                                  className={getConfidenceColor(mapping.confidence)}
                                >
                                  {getConfidenceLabel(mapping.confidence)}
                                </Badge>
                              </div>
                              <h4 className="font-medium text-foreground mb-1">
                                {mapping.display}
                              </h4>
                            </div>
                            <div className="text-right">
                              <div className="text-sm text-muted-foreground">Confidence</div>
                              <div className="text-lg font-bold text-foreground">
                                {(mapping.confidence * 100).toFixed(1)}%
                              </div>
                            </div>
                          </div>
                          <div className="text-sm text-muted-foreground">
                            ICD-11 Classification Code
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                      <h3 className="text-lg font-medium text-muted-foreground mb-2">
                        No Mappings Found
                      </h3>
                      <p className="text-muted-foreground">
                        No ICD-11 equivalents were found for this NAMASTE code
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Translate;