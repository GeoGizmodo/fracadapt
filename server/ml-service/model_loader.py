"""
RCAN Model Loader
Loads the trained RCAN model for DEM enhancement
"""
import torch
import torch.nn as nn
import os

class RCAB(nn.Module):
    """Residual Channel Attention Block - matches trained model architecture"""
    def __init__(self, n_feat, reduction=16, dropout=0.1, res_scale=0.1):
        super(RCAB, self).__init__()
        self.body = nn.Sequential(
            nn.Conv2d(n_feat, n_feat, 3, 1, 1),
            nn.ReLU(True),
            nn.Conv2d(n_feat, n_feat, 3, 1, 1)
        )
        # Channel attention - match trained model structure exactly
        # Trained model has: ca.fc.0 (Conv), ca.fc.1 (ReLU), ca.fc.2 (Conv), ca.fc.3 (Sigmoid)
        self.ca = nn.Module()
        self.ca.avg_pool = nn.AdaptiveAvgPool2d(1)
        self.ca.fc = nn.Sequential(
            nn.Conv2d(n_feat, n_feat // reduction, 1, bias=True),
            nn.ReLU(inplace=True),
            nn.Conv2d(n_feat // reduction, n_feat, 1, bias=True),
            nn.Sigmoid()
        )
        self.res_scale = res_scale
    
    def forward(self, x):
        res = self.body(x)
        # Apply channel attention
        y = self.ca.avg_pool(res)
        y = self.ca.fc(y)
        res = res * y
        res = res * self.res_scale
        return res + x

class ResidualGroup(nn.Module):
    """Residual Group containing multiple RCAB blocks - matches trained model"""
    def __init__(self, n_feat, n_resblocks, reduction=16, dropout=0.1, res_scale=0.1):
        super(ResidualGroup, self).__init__()
        modules = [RCAB(n_feat, reduction, dropout, res_scale) for _ in range(n_resblocks)]
        modules.append(nn.Conv2d(n_feat, n_feat, 3, 1, 1))
        self.body = nn.Sequential(*modules)
        self.res_scale = res_scale
    
    def forward(self, x):
        res = self.body(x)
        res = res * self.res_scale
        return x + res

class RCAN(nn.Module):
    """Residual Channel Attention Network for DEM Super-Resolution - matches trained model"""
    def __init__(self, scale=3, n_colors=1, n_feats=64, n_resgroups=10, n_resblocks=20, reduction=16, dropout=0.1, res_scale=0.1):
        super(RCAN, self).__init__()
        self.scale = scale
        
        # Shallow feature extraction
        self.head = nn.Conv2d(n_colors, n_feats, 3, 1, 1)
        
        # Deep feature extraction (Residual Groups)
        modules_body = [
            ResidualGroup(n_feats, n_resblocks, reduction, dropout, res_scale)
            for _ in range(n_resgroups)
        ]
        modules_body.append(nn.Conv2d(n_feats, n_feats, 3, 1, 1))
        self.body = nn.Sequential(*modules_body)
        
        # Upsampling - match trained model Upsampler structure
        # For scale=3: Upsampler creates [Conv(n_feats, n_feats*9), PixelShuffle(3)]
        # Then tail adds final conv: [Upsampler(...), Conv(n_feats, n_colors)]
        # Result: tail.0 = Sequential([Conv, PixelShuffle]), tail.1 = Conv
        upsampler_layers = []
        upsampler_layers.append(nn.Conv2d(n_feats, n_feats * (scale ** 2), 3, padding=1, bias=True))
        upsampler_layers.append(nn.PixelShuffle(scale))
        
        self.tail = nn.Sequential(
            nn.Sequential(*upsampler_layers),
            nn.Conv2d(n_feats, n_colors, 3, padding=1, bias=True)
        )
    
    def forward(self, x):
        x = self.head(x)
        res = self.body(x)
        res += x
        x = self.tail(res)
        return x

def load_rcan_model(model_path='rcan_dem_enhancement.pth'):
    """
    Load the trained RCAN model
    
    Args:
        model_path: Path to the model weights file
    
    Returns:
        model: Loaded RCAN model
        device: Device (cuda or cpu)
    """
    # Determine device
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    
    print(f"🔧 Loading RCAN model...")
    print(f"   Device: {device}")
    
    if torch.cuda.is_available():
        gpu_name = torch.cuda.get_device_name(0)
        print(f"   GPU: {gpu_name}")
    
    # Initialize model
    model = RCAN(
        scale=3,
        n_colors=1,
        n_feats=64,
        n_resgroups=10,
        n_resblocks=20,
        reduction=16
    )
    
    # Load weights if available
    if os.path.exists(model_path):
        print(f"   Loading weights from: {model_path}")
        # Use weights_only=False for compatibility with older PyTorch models
        checkpoint = torch.load(model_path, map_location=device, weights_only=False)
        
        # Handle different checkpoint formats
        if isinstance(checkpoint, dict):
            if 'model_state_dict' in checkpoint:
                model.load_state_dict(checkpoint['model_state_dict'])
            elif 'state_dict' in checkpoint:
                model.load_state_dict(checkpoint['state_dict'])
            else:
                model.load_state_dict(checkpoint)
        else:
            model.load_state_dict(checkpoint)
        
        print(f"   ✅ Model weights loaded successfully")
    else:
        print(f"   ⚠️  Model weights not found at {model_path}")
        print(f"   Using randomly initialized weights (for testing only)")
    
    # Move model to device and set to eval mode
    model = model.to(device)
    model.eval()
    
    print(f"   ✅ Model ready for inference")
    
    return model, device

def get_model_info(model, device):
    """
    Get information about the loaded model
    
    Returns:
        dict: Model information
    """
    total_params = sum(p.numel() for p in model.parameters())
    trainable_params = sum(p.numel() for p in model.parameters() if p.requires_grad)
    
    return {
        'total_parameters': total_params,
        'trainable_parameters': trainable_params,
        'device': str(device),
        'gpu_available': torch.cuda.is_available(),
        'gpu_name': torch.cuda.get_device_name(0) if torch.cuda.is_available() else None
    }
