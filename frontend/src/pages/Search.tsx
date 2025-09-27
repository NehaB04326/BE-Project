import { useState, useEffect } from 'react';
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import Navbar from '@/components/Navbar';
import LoadingSpinner from '@/components/LoadingSpinner';
import { searchICD, expandValueset, SearchResult, SearchResultNamaste, searchNamaste } from '@/services/api';
import { Search as SearchIcon, Database, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const Search = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [icdResults, setIcdResults] = useState<SearchResult[]>([]);
  const [namasteResults, setNamasteResults] = useState<SearchResultNamaste[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'icd' | 'namaste'>('icd');
  const { toast } = useToast();

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      toast({
        title: "Search Query Required",
        description: "Please enter a search term to continue.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      if (activeTab === 'icd') {
        const results = await searchICD(searchQuery);
        setIcdResults(results);
      } else {
        const results = await searchNamaste(searchQuery);
        setNamasteResults(results);
      }

      toast({
        title: "Search Completed",
        description: `Found results for "${searchQuery}"`,
      });
    } catch (error) {
      toast({
        title: "Search Failed",
        description: "Unable to search codes. Please check your connection and try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  useEffect(() => {
    // Clear results and query when switching tabs
    setIcdResults([]);
    setNamasteResults([]);
    setSearchQuery('');
  }, [activeTab]);

  const renderResults = (
    results: SearchResult[] | SearchResultNamaste[],
    type: 'icd' | 'namaste'
  ) => {
    if (results.length === 0) {
      return (
        <div className="text-center py-12">
          <Database className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium text-muted-foreground mb-2">No Results Found</h3>
          <p className="text-muted-foreground">Try searching with different keywords</p>
        </div>
      );
    }

    return (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            {type === 'icd' ? (
              <>
                <TableHead>Title</TableHead>
                <TableHead>Type</TableHead>
              </>
            ) : (
              <>
                <TableHead>Sanskrit Name</TableHead>
                <TableHead>English Name</TableHead>
                <TableHead>Synonyms</TableHead>
              </>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {results.map((result, index) => (
            <TableRow key={'id' in result ? result.id || index : index}>
              <TableCell className="whitespace-normal">
                <Badge variant="outline" className="font-mono">
                  {result.code}
                </Badge>
              </TableCell>
  
              {type === 'icd' ? (
                <>
                  <TableCell className="whitespace-normal">
                    <p className="font-bold mb-1 text-xl">{result.title}</p>
                    {result.synonyms && result.synonyms.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {result.synonyms.map((syn, i) => (
                          <Badge key={i} variant="secondary" className="text-sm">
                            {syn}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    <Badge variant="secondary">{result.type?.toUpperCase()}</Badge>
                  </TableCell>
                </>
              ) : (
                <>
                  <TableCell className="whitespace-normal">{(result as SearchResultNamaste).sanskritName}</TableCell>
                  <TableCell className="whitespace-normal">{(result as SearchResultNamaste).englishName}</TableCell>
                  <TableCell className="whitespace-normal">{(result as SearchResultNamaste).synonyms}</TableCell>
                </>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-4">Search Medical Codes</h1>
          <p className="text-lg text-muted-foreground">
            Search and explore ICD-11 and NAMASTE medical coding systems
          </p>
        </div>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SearchIcon className="w-5 h-5" /> Code Search
            </CardTitle>
            <CardDescription>
              Search through medical codes with intelligent auto-complete functionality
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'icd' | 'namaste')} className="space-y-6">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="icd">ICD-11 Codes</TabsTrigger>
                <TabsTrigger value="namaste">NAMASTE Codes</TabsTrigger>
              </TabsList>

              <div className="flex gap-4">
                <Input
                  placeholder={`Search ${activeTab === 'icd' ? 'ICD-11' : 'NAMASTE'} by name or description...`}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyPress={handleKeyPress}
                  className="flex-1"
                />
                <Button onClick={handleSearch} disabled={isLoading} className="px-8">
                  {isLoading ? <LoadingSpinner size="sm" /> : <><SearchIcon className="w-4 h-4 mr-2" /> Search</>}
                </Button>
              </div>

              <TabsContent value="icd" className="space-y-4">
                <div className="bg-muted rounded-lg p-4 flex items-center gap-2 mb-2">
                  <AlertCircle className="w-5 h-5 text-primary" />
                  <h3 className="font-medium">ICD-11 Search</h3>
                </div>
                {isLoading ? <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div> : renderResults(icdResults, 'icd')}
              </TabsContent>

              <TabsContent value="namaste" className="space-y-4">
                <div className="bg-muted rounded-lg p-4 flex items-center gap-2 mb-2">
                  <AlertCircle className="w-5 h-5 text-secondary" />
                  <h3 className="font-medium">NAMASTE Search</h3>
                </div>
                {isLoading ? <div className="flex justify-center py-12"><LoadingSpinner size="lg" /></div> : renderResults(namasteResults, 'namaste')}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Search;
