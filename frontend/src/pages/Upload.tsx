import { useState, useRef } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import Navbar from '@/components/Navbar';
import LoadingSpinner from '@/components/LoadingSpinner';
import { uploadCSV } from '@/services/api';
import { Upload as UploadIcon, FileText, CheckCircle, AlertCircle, Download } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const Upload = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<any>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const isCSV = file.type === "text/csv" || !file.name.endsWith(".csv"); 
      const isXLSX = 
        file.type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
        file.type === "application/vnd.ms-excel" ||
        file.name.endsWith(".xlsx");

      if (!isCSV && !isXLSX) {
        toast({
          title: "Invalid File Type",
          description: "Please select a CSV file.",
          variant: "destructive",
        });
        return;
      }
      setSelectedFile(file);
      setUploadResult(null);
      setUploadError(null);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      toast({
        title: "No File Selected",
        description: "Please select a CSV file to upload.",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    
    try {
      const result = await uploadCSV(selectedFile);
      setUploadResult(result);
      toast({
        title: "Upload Successful",
        description: `Successfully processed ${selectedFile.name}`,
      });
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || 'Upload failed';
      setUploadError(errorMessage);
      toast({
        title: "Upload Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      const isCSV = file.type === "text/csv" || file.name.endsWith(".csv");
      const isXLSX =
        file.type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
        file.type === "application/vnd.ms-excel" ||
        file.name.endsWith(".xlsx");

      if (isCSV || isXLSX) {
        setSelectedFile(file);
        setUploadResult(null);
        setUploadError(null);
      } else {
        toast({
          title: "Invalid File Type", 
          description: "Please select a CSV or XLSX file.",
          variant: "destructive",
        });
      }
    }
  };

  const downloadSampleCSV = () => {
    const sampleData = [
      ['code', 'display', 'system'],
      ['001', 'Fever', 'NAMASTE'],
      ['002', 'Cough', 'NAMASTE'],
      ['003', 'Headache', 'NAMASTE']
    ];
    
    const csvContent = sampleData.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'namaste_sample.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-4">
            Upload CSV Data
          </h1>
          <p className="text-lg text-muted-foreground">
            Upload NAMASTE medical data in CSV format for processing and integration
          </p>
        </div>

        <div className="space-y-6">
          {/* Instructions Card */}
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Upload Instructions
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <h4 className="font-medium mb-2">Required Format:</h4>
                  <ul className="space-y-1 text-muted-foreground">
                    <li>• CSV or XLSX file format (.csv, .xlsx)</li>
                    <li>• Headers: code, display, system</li>
                    <li>• UTF-8 encoding</li>
                    <li>• Maximum file size: 50MB</li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-medium mb-2">Example Structure:</h4>
                  <div className="bg-muted rounded p-3 font-mono text-xs">
                    code,display,system<br/>
                    001,Fever,NAMASTE<br/>
                    002,Cough,NAMASTE
                  </div>
                </div>
              </div>
              <Button variant="outline" onClick={downloadSampleCSV} className="w-full md:w-auto">
                <Download className="w-4 h-4 mr-2" />
                Download Sample CSV
              </Button>
            </CardContent>
          </Card>

          {/* Upload Card */}
          <Card className="shadow-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UploadIcon className="w-5 h-5" />
                File Upload
              </CardTitle>
              <CardDescription>
                Select or drag and drop your NAMASTE CSV/XLSX file
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Drag and Drop Area */}
              <div
                className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary/50 transition-colors cursor-pointer"
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv, .xlsx"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <UploadIcon className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-lg font-medium mb-2">
                  {selectedFile ? selectedFile.name : 'Choose a file or drag it here'}
                </p>
                <p className="text-muted-foreground">
                  {selectedFile 
                    ? `File size: ${(selectedFile.size / 1024).toFixed(1)} KB`
                    : 'CSV or XLSX files up to 50MB'
                  }
                </p>
              </div>

              {/* Upload Button */}
              <Button
                onClick={handleUpload}
                disabled={!selectedFile || isUploading}
                size="lg"
                className="w-full"
              >
                {isUploading ? (
                  <>
                    <LoadingSpinner size="sm" className="mr-2" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <UploadIcon className="w-4 h-4 mr-2" />
                    Upload File
                  </>
                )}
              </Button>

              {/* Results */}
              {uploadResult && (
                <Alert className="bg-success/10 border-success text-success">
                  <CheckCircle className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Upload Successful!</strong>
                    <div className="mt-2 space-y-1 text-sm">
                      <div>Records processed: {uploadResult.recordsProcessed || 'N/A'}</div>
                      <div>Status: {uploadResult.status || 'Completed'}</div>
                      {uploadResult.message && <div>Message: {uploadResult.message}</div>}
                    </div>
                  </AlertDescription>
                </Alert>
              )}

              {uploadError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Upload Failed:</strong> {uploadError}
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Upload;