import { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Navbar from '@/components/Navbar';
import LoadingSpinner from '@/components/LoadingSpinner';
import { getAuditLogs, AuditLog } from '@/services/api';
import { Activity, Search, RefreshCw, Filter, Calendar, User } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

const AuditLogs = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [filteredLogs, setFilteredLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const { toast } = useToast();

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const auditLogs = await getAuditLogs();
      setLogs(auditLogs);
      setFilteredLogs(auditLogs);
    } catch (error) {
      toast({
        title: "Failed to Load Logs",
        description: "Unable to fetch audit logs. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  useEffect(() => {
    let filtered = logs;

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(log =>
        log.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.details.toLowerCase().includes(searchTerm.toLowerCase()) ||
        log.userId?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    // Filter by action type
    if (actionFilter !== 'all') {
      filtered = filtered.filter(log =>
        log.action.toLowerCase().includes(actionFilter.toLowerCase())
      );
    }

    setFilteredLogs(filtered);
  }, [logs, searchTerm, actionFilter]);

  const getActionBadgeVariant = (action: string) => {
    const actionLower = action.toLowerCase();
    if (actionLower.includes('create') || actionLower.includes('upload')) return 'default';
    if (actionLower.includes('update') || actionLower.includes('translate')) return 'secondary';
    if (actionLower.includes('delete')) return 'destructive';
    if (actionLower.includes('search') || actionLower.includes('view')) return 'outline';
    return 'outline';
  };

  const formatTimestamp = (timestamp: string) => {
    try {
      return new Date(timestamp).toLocaleString();
    } catch {
      return timestamp;
    }
  };

  // Mock data for demonstration if no logs are returned
  const mockLogs: AuditLog[] = [
    {
      id: '1',
      timestamp: new Date().toISOString(),
      action: 'SEARCH_ICD',
      userId: 'user123',
      details: 'Searched for ICD codes with query: fever'
    },
    {
      id: '2',
      timestamp: new Date(Date.now() - 300000).toISOString(),
      action: 'UPLOAD_CSV',
      userId: 'user456',
      details: 'Uploaded NAMASTE CSV file: medical_codes.csv'
    },
    {
      id: '3',
      timestamp: new Date(Date.now() - 600000).toISOString(),
      action: 'TRANSLATE_CODE',
      userId: 'user789',
      details: 'Translated NAMASTE code NAM001 to ICD-11'
    },
    {
      id: '4',
      timestamp: new Date(Date.now() - 900000).toISOString(),
      action: 'FHIR_BUNDLE_SUBMIT',
      userId: 'user123',
      details: 'Submitted FHIR Bundle with 5 resources'
    },
    {
      id: '5',
      timestamp: new Date(Date.now() - 1200000).toISOString(),
      action: 'CONSENT_UPDATE',
      userId: 'user456',
      details: 'Updated patient consent for patient-001'
    }
  ];

  const displayLogs = filteredLogs.length > 0 ? filteredLogs : (logs.length === 0 && !isLoading ? mockLogs : []);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-4">
            Audit Logs
          </h1>
          <p className="text-lg text-muted-foreground">
            Monitor system activity and track all data processing operations
          </p>
        </div>

        <Card className="shadow-card">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="w-5 h-5" />
                  System Activity Log
                </CardTitle>
                <CardDescription>
                  Real-time monitoring of user actions and system events
                </CardDescription>
              </div>
              <Button onClick={fetchLogs} disabled={isLoading} variant="outline">
                <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search logs by action, user, or details..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <Select value={actionFilter} onValueChange={setActionFilter}>
                <SelectTrigger className="w-full sm:w-48">
                  <Filter className="w-4 h-4 mr-2" />
                  <SelectValue placeholder="Filter by action" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Actions</SelectItem>
                  <SelectItem value="search">Search</SelectItem>
                  <SelectItem value="upload">Upload</SelectItem>
                  <SelectItem value="translate">Translate</SelectItem>
                  <SelectItem value="fhir">FHIR</SelectItem>
                  <SelectItem value="consent">Consent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Summary Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-muted rounded-lg p-4 text-center">
                <div className="text-2xl font-bold text-foreground">{displayLogs.length}</div>
                <div className="text-sm text-muted-foreground">Total Records</div>
              </div>
              <div className="bg-muted rounded-lg p-4 text-center">
                <div className="text-2xl font-bold text-foreground">
                  {new Set(displayLogs.map(log => log.userId)).size}
                </div>
                <div className="text-sm text-muted-foreground">Unique Users</div>
              </div>
              <div className="bg-muted rounded-lg p-4 text-center">
                <div className="text-2xl font-bold text-foreground">
                  {new Set(displayLogs.map(log => log.action)).size}
                </div>
                <div className="text-sm text-muted-foreground">Action Types</div>
              </div>
            </div>

            {/* Logs Table */}
            {isLoading ? (
              <div className="flex justify-center py-12">
                <LoadingSpinner size="lg" />
              </div>
            ) : displayLogs.length > 0 ? (
              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-48">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4" />
                          Timestamp
                        </div>
                      </TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4" />
                          User ID
                        </div>
                      </TableHead>
                      <TableHead>Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {displayLogs.map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="font-mono text-sm">
                          {formatTimestamp(log.timestamp)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={getActionBadgeVariant(log.action)}>
                            {log.action}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {log.userId ? (
                            <Badge variant="outline" className="font-mono">
                              {log.userId}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell className="max-w-md">
                          <div className="truncate" title={log.details}>
                            {log.details}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-12">
                <Activity className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium text-muted-foreground mb-2">
                  No Audit Logs Found
                </h3>
                <p className="text-muted-foreground">
                  {searchTerm || actionFilter !== 'all' 
                    ? 'Try adjusting your search filters'
                    : 'System activity will appear here as users interact with the platform'
                  }
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AuditLogs;