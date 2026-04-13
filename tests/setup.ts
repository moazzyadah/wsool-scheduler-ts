// Sets default env vars so modules that validate env on import don't crash during test collection.
process.env.WEBHOOK_AUTH_USER ??= "test_user";
process.env.WEBHOOK_AUTH_PASS ??= "test_pass";
process.env.ANTHROPIC_API_KEY ??= "test_anthropic_key";
process.env.S3_ENDPOINT ??= "https://example.r2.cloudflarestorage.com";
process.env.S3_ACCESS_KEY_ID ??= "test_access";
process.env.S3_SECRET_ACCESS_KEY ??= "test_secret";
process.env.S3_BUCKET ??= "test-bucket";
process.env.S3_REGION ??= "auto";
process.env.S3_PUBLIC_BASE_URL ??= "https://cdn.example.com";
process.env.METRICOOL_API_TOKEN ??= "test_metricool";
process.env.NCA_TOOLKIT_URL ??= "https://nca.example.com";
process.env.CLIENTS_SHEET_ID ??= "test_sheet";
process.env.GOOGLE_SERVICE_ACCOUNT_JSON ??= Buffer.from('{"type":"service_account"}').toString("base64");
process.env.EVOLUTION_API_URL ??= "https://evo.example.com";
process.env.EVOLUTION_API_KEY ??= "test_evo_key";
process.env.EVOLUTION_INSTANCE ??= "test_instance";
process.env.NOTIFY_WHATSAPP_NUMBER ??= "905530983383";
