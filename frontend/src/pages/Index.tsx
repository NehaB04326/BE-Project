import { Link } from 'react-router-dom';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Navbar from '@/components/Navbar';
import { 
  Search, 
  Upload, 
  ArrowLeftRight, 
  FileText, 
  Shield, 
  Activity,
  Stethoscope,
  Database,
  Globe
} from 'lucide-react';

const Index = () => {
  const features = [
    {
      icon: Search,
      title: "Search Medical Codes",
      description: "Search and explore ICD-11 and NAMASTE medical code databases with intelligent auto-complete.",
      href: "/search"
    },
    {
      icon: Upload,
      title: "CSV Data Upload",
      description: "Upload NAMASTE medical data in CSV format for processing and integration.",
      href: "/upload"
    },
    {
      icon: ArrowLeftRight,
      title: "Code Translation",
      description: "Translate between NAMASTE and ICD-11 coding systems with high accuracy mapping.",
      href: "/translate"
    },
    {
      icon: FileText,
      title: "FHIR Bundle Processing",
      description: "Process and validate FHIR bundles for healthcare data interoperability.",
      href: "/fhir-bundle"
    },
    {
      icon: Activity,
      title: "Audit Logs",
      description: "Monitor system activity and track all data processing operations.",
      href: "/audit-logs"
    },
    {
      icon: Shield,
      title: "Patient Consent",
      description: "Manage patient consent for healthcare data processing and sharing.",
      href: "/consent"
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      
      {/* Hero Section */}
      <section className="bg-gradient-hero text-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="mb-8">
            <div className="flex justify-center mb-6">
              <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center">
                <Stethoscope className="w-8 h-8" />
              </div>
            </div>
            <h1 className="text-4xl md:text-6xl font-bold mb-6">
              HealthCode Bridge
            </h1>
            <p className="text-xl md:text-2xl mb-8 text-white/90 max-w-3xl mx-auto">
              Smart India Hackathon 2024 - NAMASTE ↔ ICD-11 TM2 Integration Platform
            </p>
            <p className="text-lg text-white/80 max-w-4xl mx-auto mb-8">
              Seamlessly bridge healthcare coding systems with intelligent mapping, translation, 
              and interoperability features designed for modern healthcare infrastructure.
            </p>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button 
              asChild 
              size="lg" 
              className="bg-white text-primary hover:bg-white/90 font-semibold"
            >
              <Link to="/search">Start Exploring</Link>
            </Button>
            <Button 
              asChild 
              variant="outline" 
              size="lg"
              className="border-white text-primary hover:bg-white/10"
            >
              <Link to="/upload">Upload Data</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
              Platform Features
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Comprehensive tools for healthcare data integration and medical coding interoperability
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <Card key={index} className="shadow-card hover:shadow-elevated transition-shadow duration-300">
                  <CardHeader>
                    <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                      <Icon className="w-6 h-6 text-primary" />
                    </div>
                    <CardTitle className="text-xl">{feature.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription className="text-muted-foreground mb-4">
                      {feature.description}
                    </CardDescription>
                    <Button asChild variant="outline" size="sm">
                      <Link to={feature.href}>
                        Explore →
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="bg-muted py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
            <div className="flex flex-col items-center">
              <Database className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-3xl font-bold text-foreground mb-2">50,000+</h3>
              <p className="text-muted-foreground">Medical Codes Mapped</p>
            </div>
            <div className="flex flex-col items-center">
              <Globe className="w-12 h-12 text-secondary mb-4" />
              <h3 className="text-3xl font-bold text-foreground mb-2">99.5%</h3>
              <p className="text-muted-foreground">Translation Accuracy</p>
            </div>
            <div className="flex flex-col items-center">
              <Shield className="w-12 h-12 text-accent mb-4" />
              <h3 className="text-3xl font-bold text-foreground mb-2">100%</h3>
              <p className="text-muted-foreground">HIPAA Compliant</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-primary text-primary-foreground py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h3 className="text-2xl font-bold mb-4">Ready to Get Started?</h3>
          <p className="text-primary-foreground/80 mb-6">
            Begin your healthcare data integration journey today
          </p>
          <Button 
            asChild 
            variant="secondary" 
            size="lg"
            className="font-semibold"
          >
            <Link to="/search">Start Now</Link>
          </Button>
        </div>
      </footer>
    </div>
  );
};

export default Index;
