#!/usr/bin/env python3
"""
FracAdapt DoD Architecture Diagram Generator
Generates professional architecture diagrams with official AWS icons
Output: PNG and PDF formats

Installation:
    pip install diagrams graphviz

Usage:
    python generate_architecture_diagram.py
"""

from diagrams import Diagram, Cluster, Edge
from diagrams.aws.compute import ECS, Fargate
from diagrams.aws.network import CloudFront, VPC, PrivateSubnet, PublicSubnet, ALB
from diagrams.aws.storage import S3
from diagrams.aws.database import ElastiCache, Dynamodb
from diagrams.aws.ml import Sagemaker, Bedrock
from diagrams.aws.security import KMS, SecretsManager, WAF, Shield
from diagrams.aws.management import Cloudwatch
from diagrams.aws.integration import Eventbridge
from diagrams.onprem.client import Users
from diagrams.onprem.compute import Server
from diagrams.programming.framework import React
from diagrams.custom import Custom

# Configuration
DIAGRAM_NAME = "FracAdapt_DoD_Architecture_Phase_I_updates"
OUTPUT_FORMAT = "png"  # Can be "png", "jpg", "svg", or "pdf"
DIRECTION = "TB"  # Top to Bottom (or "LR" for Left to Right)

# Diagram attributes
graph_attr = {
    "fontsize": "16",
    "bgcolor": "white",
    "pad": "0.5",
    "splines": "ortho",  # Orthogonal edges (right angles)
    "nodesep": "0.8",
    "ranksep": "1.0"
}

node_attr = {
    "fontsize": "12",
    "fontname": "Arial"
}

edge_attr = {
    "fontsize": "10",
    "fontname": "Arial"
}

with Diagram(
    name=DIAGRAM_NAME,
    filename=DIAGRAM_NAME,
    outformat=OUTPUT_FORMAT,
    direction=DIRECTION,
    graph_attr=graph_attr,
    node_attr=node_attr,
    edge_attr=edge_attr,
    show=False  # Set to True to open diagram automatically
):
    
    # ========== Users ==========
    users = Users("DoD Personnel\n(Browser)")
    
    # ========== CloudFront + Security ==========
    with Cluster("Edge Security & CDN"):
        waf = WAF("AWS WAF\nSQL/XSS Protection")
        shield = Shield("AWS Shield\nDDoS Protection")
        cloudfront = CloudFront("CloudFront CDN\nTLS 1.3")
        
        waf >> Edge(label="filters", color="red") >> shield >> cloudfront
    
    # ========== Frontend (Amplify) ==========
    with Cluster("Frontend (Static)"):
        amplify_s3 = S3("Amplify S3\nReact Build")
        amplify_app = React("React Dashboard\nLeaflet Maps\nTerrain UI")
        
        amplify_s3 >> Edge(label="serves") >> amplify_app
    
    # ========== Backend API ==========
    with Cluster("Backend API (Containerized)"):
        with Cluster("VPC"):
            with Cluster("Public Subnet"):
                alb = ALB("Application\nLoad Balancer")
            
            with Cluster("Private Subnet"):
                ecs = ECS("ECS Fargate\nNode.js + Express")
                
                with Cluster("API Services"):
                    api_auth = Server("API Auth\nJWT + Keys")
                    rate_limiter = Server("Rate Limiter\n100/15min")
                    audit_log = Server("Audit Logger")
                
                alb >> Edge(label="routes") >> ecs
                ecs >> api_auth
                ecs >> rate_limiter
                ecs >> audit_log
    
    # ========== ML Models (SageMaker + Bedrock) ==========
    with Cluster("Machine Learning & AI Reasoning"):
        with Cluster("SageMaker Endpoints"):
            gan_endpoint = Sagemaker("GAN Endpoint\nESRGAN\n30m → 10m\nml.g4dn.xlarge")
        
        with Cluster("AWS Bedrock Agentcore"):
            bedrock_agent = Bedrock("Bedrock Agentcore\nAI Reasoning Engine")
            knowledge_base = Server("Knowledge Base\nVehicle Manuals\nMaintenance Docs")
            bedrock_agent >> Edge(label="accesses") >> knowledge_base
        
        with Cluster("Rule-Based Physics Engine"):
            physics_engine = Server("Physics Formulas\nComponent Stress\nWear Calculations")
    
    # ========== Data Storage ==========
    with Cluster("Data & Cache"):
        redis = ElastiCache("ElastiCache\nRedis (L1)\n30-day TTL")
        s3_cache = S3("S3 Cache (L2)\nIntelligent-Tiering\nKMS Encrypted")
        dynamodb = Dynamodb("DynamoDB\nAudit Trail\nUser Activity")
    
    # ========== Secrets & Monitoring ==========
    with Cluster("Security & Monitoring"):
        secrets = SecretsManager("Secrets Manager\nAPI Keys\nRotation: 90d")
        kms = KMS("KMS\nEncryption Keys\nFIPS 140-2")
        cloudwatch = Cloudwatch("CloudWatch\nLogs + Metrics\nDashboards")
        s3_audit = S3("S3 Audit\nWORM\n7-yr Retention")
    
    # ========== External APIs (Proxied) ==========
    with Cluster("External Data Sources\n(Proxied via Backend)"):
        opentopo = Server("OpenTopography\nSRTM 30m DEM")
        planet = Server("Planet Labs\n3m Satellite")
        ors = Server("OpenRouteService\nRouting")
        meteo = Server("Open-Meteo\nWeather")
    
    # ========== Connections ==========
    
    # User to Frontend
    users >> Edge(label="HTTPS", color="darkgreen") >> waf
    cloudfront >> Edge(label="serves static", color="blue") >> amplify_app
    
    # Frontend to Backend
    amplify_app >> Edge(label="API calls\nHTTPS + API Key", color="darkgreen") >> cloudfront
    cloudfront >> Edge(label="routes", color="blue") >> alb
    
    # Backend to External APIs
    ecs >> Edge(label="proxied\nAPI calls", color="orange") >> opentopo
    ecs >> Edge(label="proxied\nAPI calls", color="orange") >> planet
    ecs >> Edge(label="proxied\nAPI calls", color="orange") >> ors
    ecs >> Edge(label="proxied\nAPI calls", color="orange") >> meteo
    
    # Backend to ML Models
    ecs >> Edge(label="VPC PrivateLink\nIAM Auth", color="purple") >> gan_endpoint
    ecs >> Edge(label="API calls\nSensor Data\nMaintenance History", color="purple") >> bedrock_agent
    bedrock_agent >> Edge(label="reasoning output", color="purple") >> physics_engine
    physics_engine >> Edge(label="component predictions", color="purple") >> ecs
    
    # Backend to Data/Cache
    ecs >> Edge(label="read/write", color="brown") >> redis
    ecs >> Edge(label="read/write\nKMS encrypted", color="brown") >> s3_cache
    ecs >> Edge(label="write audit", color="red") >> dynamodb
    
    # Backend to Secrets/Monitoring
    ecs >> Edge(label="fetch secrets", color="darkred") >> secrets
    ecs << Edge(label="encrypt/decrypt", color="darkred") >> kms
    ecs >> Edge(label="logs + metrics", color="gray") >> cloudwatch
    audit_log >> Edge(label="archive", color="red") >> s3_audit
    
    # ML Models to Cache
    gan_endpoint >> Edge(label="cache results", color="purple", style="dashed") >> s3_cache
    bedrock_agent >> Edge(label="cache predictions", color="purple", style="dashed") >> s3_cache

print(f"""
╔═══════════════════════════════════════════════════════════════════════╗
║  ✅ Architecture Diagram Generated Successfully!                      ║
╚═══════════════════════════════════════════════════════════════════════╝

📄 Output file: {DIAGRAM_NAME}.{OUTPUT_FORMAT}
📍 Location: Current directory

To view:
  - PNG/JPG: Open with any image viewer
  - PDF: Open with Adobe Reader or browser
  - SVG: Open in browser or Inkscape

To regenerate with different format, edit OUTPUT_FORMAT variable:
  - "png" (default, high quality)
  - "pdf" (professional, scalable)
  - "svg" (web-friendly, editable)
  - "jpg" (compressed)

Need modifications? Edit this script and run again!
""")

