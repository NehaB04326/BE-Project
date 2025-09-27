import { useState } from 'react';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Navbar from '@/components/Navbar';
import LoadingSpinner from '@/components/LoadingSpinner';
import { translateCode, TranslationResult } from '@/services/api';
import { ArrowLeftRight, Code, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const Translate = () => {
  const [namasteCode, setNamasteCode] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationResult, setTranslationResult] = useState<TranslationResult[] | null>(null);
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
        description: `Found ${result.length || 0} mappings`,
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
    if (confidence >= 0.5) return 'bg-success text-success-foreground';
    if (confidence >= 0.3) return 'bg-warning text-warning-foreground';
    return 'bg-destructive text-destructive-foreground';
  };

  const getConfidenceLabel = (confidence: number) => {
    if (confidence >= 0.5) return 'High Confidence';
    if (confidence >= 0.3) return 'Medium Confidence';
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
          {/* Input Section */}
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
                <Input
                  placeholder="Enter NAMASTE code (e.g., Z59)"
                  value={namasteCode}
                  onChange={(e) => setNamasteCode(e.target.value)}
                  onKeyPress={handleKeyPress}
                  className="font-mono"
                />
                <Button onClick={handleTranslate} disabled={isTranslating} className="px-8">
                  {isTranslating ? <LoadingSpinner size="sm" /> : "Translate"}
                </Button>
              </div>

              <div className="bg-muted rounded-lg p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Code className="w-5 h-5 text-primary" />
                  <h3 className="font-medium">Translation Process</h3>
                </div>
                <p className="text-sm text-muted-foreground">
                  Each NAMASTE code may map directly to one ICD-11 equivalent with a similarity confidence score.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Error */}
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Translation Error:</strong> {error}
              </AlertDescription>
            </Alert>
          )}

          {/* Loading */}
          {isTranslating && (
            <Card className="shadow-card">
              <CardContent className="py-12 text-center">
                <LoadingSpinner size="lg" className="mb-4" />
                <h3 className="text-lg font-medium mb-2">Translating Code...</h3>
                <p className="text-muted-foreground">
                  Analyzing NAMASTE code and finding ICD-11 mappings
                </p>
              </CardContent>
            </Card>
          )}

          {/* Results */}
          {translationResult && (
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle>Mappings ({translationResult.length})</CardTitle>
                <CardDescription>Recommended NAMASTE → ICD-11 pairs</CardDescription>
              </CardHeader>
              <CardContent>
                {translationResult.length > 0 ? (
                  <div className="space-y-4">
                    {translationResult.map((mapping, index) => (
                      <div
                        key={index}
                        className="border border-border rounded-lg p-4 hover:shadow-md transition-shadow"
                      >
                        {/* NAMASTE side */}
                        <div className="mb-3">
                          <Badge variant="outline" className="font-mono">
                            {mapping.NAMASTE_code}
                          </Badge>
                          <h4 className="font-medium text-foreground mt-2">{mapping.NAMASTE_text}</h4>
                        </div>

                        {/* ICD side */}
                        <div className="mb-3">
                          <div className="text-sm text-muted-foreground">Mapped ICD-11 Code</div>
                          <div className="flex items-center gap-2">
                            <Badge className="font-mono">{mapping.closest_ICD11_code}</Badge>
                            <span className="font-medium">{mapping.closest_ICD11_name}</span>
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">
                            Synonyms: {mapping.closest_ICD11_synonyms}
                          </p>
                        </div>

                        {/* Confidence */}
                        <div className="flex justify-between items-center">
                          <Badge className={getConfidenceColor(mapping.similarity_score)}>
                            {getConfidenceLabel(mapping.similarity_score)}
                          </Badge>
                          <span className="text-lg font-bold">
                            {(mapping.similarity_score * 100).toFixed(1)}%
                          </span>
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
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default Translate;
