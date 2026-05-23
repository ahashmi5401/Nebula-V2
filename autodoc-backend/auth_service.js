const http = require('http');
const crypto = require('crypto');

const PROJECT_ID = "nebula-studio-d612f";
const JWKS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedKeys = {};
let keysExpiration = 0;

async function fetchKeys() {
    if (Date.now() < keysExpiration) return cachedKeys;
    try {
        const res = await fetch(JWKS_URL);
        cachedKeys = await res.json();
        const cacheControl = res.headers.get('cache-control') || '';
        const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
        const maxAge = maxAgeMatch ? parseInt(maxAgeMatch[1], 10) : 3600;
        keysExpiration = Date.now() + (maxAge * 1000);
        return cachedKeys;
    } catch (e) {
        console.error("Failed to fetch JWKS:", e);
        return cachedKeys;
    }
}

function decodeJwt(token) {
    const parts = token.split('.');
    if (parts.length !== 3) throw new Error("Invalid JWT format");
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    const signature = parts[2];
    return { header, payload, signature, signedContent: `${parts[0]}.${parts[1]}` };
}

async function verifyToken(token) {
    const { header, payload, signedContent, signature } = decodeJwt(token);
    const keys = await fetchKeys();
    
    if (!keys[header.kid]) throw new Error("Public key not found for kid");
    
    const verify = crypto.createVerify('RSA-SHA256');
    verify.update(signedContent);
    const isValid = verify.verify(keys[header.kid], signature, 'base64url');
    
    if (!isValid) throw new Error("Invalid JWT signature");
    
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp < now) throw new Error("Token expired");
    if (payload.iat > now) throw new Error("Token issued in the future");
    
    if (payload.aud !== PROJECT_ID) throw new Error("Invalid audience");
    if (payload.iss !== `https://securetoken.google.com/${PROJECT_ID}`) throw new Error("Invalid issuer");

    return payload;
}

// REST API call to Firestore
async function checkFirestoreVerification(uid, projectId) {
    try {
        const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${uid}`;
        const res = await fetch(url);
        if (!res.ok) return false;
        const data = await res.json();
        return data.fields && data.fields.verified && data.fields.verified.booleanValue === true;
    } catch (e) {
        console.error("Firestore lookup failed:", e);
        return false;
    }
}

const server = http.createServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/verify') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', async () => {
            res.setHeader('Content-Type', 'application/json');
            try {
                const { token, projectId } = JSON.parse(body);
                if (!token) throw new Error("Missing token");
                
                // Layer 1: JWT Signature & Identity Proof
                const payload = await verifyToken(token);
                
                const uid = payload.sub; // Correct claim
                const provider = payload.firebase.sign_in_provider;
                let isVerified = payload.email_verified || false;
                
                const pid = projectId || payload.aud;

                // Layer 2: Dual Verification via Firestore (if not Google)
                if (provider !== 'google.com') {
                    const firestoreVerified = await checkFirestoreVerification(uid, pid);
                    isVerified = firestoreVerified;
                } else {
                    isVerified = true;
                }

                // Zero Trust Result
                const isAuthorized = isVerified || provider === 'google.com';

                res.writeHead(200);
                res.end(JSON.stringify({
                    valid: true,
                    uid,
                    provider,
                    verified: isVerified,
                    authorized: isAuthorized
                }));
            } catch (err) {
                res.writeHead(401);
                res.end(JSON.stringify({ valid: false, error: err.message }));
            }
        });
    } else {
        res.writeHead(404);
        res.end();
    }
});

const PORT = 18081;
server.listen(PORT, '127.0.0.1', () => {
    console.log(`Auth Validator Sidecar listening on 127.0.0.1:${PORT}`);
});
