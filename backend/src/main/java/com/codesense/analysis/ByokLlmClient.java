package com.codesense.analysis;

import com.codesense.config.LlmRestClientTimeouts;
import com.codesense.validation.InvalidSubmissionException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * "Bring your own key": the site supplies no AI. Each request carries the
 * user's own provider, key and optional model in headers (set by the
 * frontend from the browser's localStorage). The key is used for this one
 * call and never stored or logged.
 *
 * <p>Every provider here speaks the OpenAI chat-completions format, so one
 * client covers them all. Base URLs are a fixed allow-list, never taken from
 * the request, so the server can't be pointed at arbitrary hosts (SSRF).
 */
@Service
@ConditionalOnProperty(prefix = "llm", name = "provider", havingValue = "byok")
class ByokLlmClient implements LlmClient {

    static final String PROVIDER_HEADER = "X-LLM-Provider";
    static final String KEY_HEADER = "X-LLM-Key";
    static final String MODEL_HEADER = "X-LLM-Model";

    record Provider(String label, String baseUrl, String defaultModel) {
    }

    // Keep in sync with frontend/src/lib/llmSettings.js.
    static final Map<String, Provider> PROVIDERS = Map.of(
            "groq", new Provider("Groq", "https://api.groq.com/openai/v1", "openai/gpt-oss-120b"),
            "gemini", new Provider("Gemini", "https://generativelanguage.googleapis.com/v1beta/openai", "gemini-flash-lite-latest"),
            "openai", new Provider("OpenAI", "https://api.openai.com/v1", "gpt-4o-mini"),
            "openrouter", new Provider("OpenRouter", "https://openrouter.ai/api/v1", "openrouter/auto"),
            "anthropic", new Provider("Anthropic", "https://api.anthropic.com/v1", "claude-haiku-5-5")
    );

    private static final Pattern KEY_SHAPE = Pattern.compile("[\\x21-\\x7E]{10,300}");
    private static final Pattern MODEL_SHAPE = Pattern.compile("[A-Za-z0-9._:/-]{1,100}");

    static final String NO_KEY_MESSAGE =
            "No AI key set. Open Settings and add your own API key (e.g. a free Groq key) to use AI features.";

    private final ObjectMapper objectMapper;
    private final Map<String, RestClient> clients;

    ByokLlmClient(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.clients = PROVIDERS.entrySet().stream().collect(java.util.stream.Collectors.toUnmodifiableMap(
                Map.Entry::getKey,
                e -> RestClient.builder()
                        .baseUrl(e.getValue().baseUrl())
                        .requestFactory(LlmRestClientTimeouts.hostedProviderFactory())
                        .build()));
    }

    @Override
    public AnalysisResult analyze(String codeSnippet) {
        return LlmResponseParser.parse(currentLabel(), chat(SYSTEM_PROMPT, codeSnippet), objectMapper);
    }

    @Override
    public String completeRaw(String systemPrompt, String userMessage) {
        return LlmResponseParser.stripCodeFences(chat(systemPrompt, userMessage));
    }

    private String chat(String systemPrompt, String userMessage) {
        Settings s = readSettings();
        GithubModelsChatRequest body = new GithubModelsChatRequest(s.model(), List.of(
                new GithubModelsMessage("system", systemPrompt),
                new GithubModelsMessage("user", userMessage)), reasoningEffortFor(s));
        try {
            return LlmClientSupport.callAndExtractText(s.provider().label(),
                    () -> clients.get(s.providerId()).post().uri("/chat/completions")
                            .header("Authorization", "Bearer " + s.key())
                            .body(body).retrieve().body(GithubModelsChatResponse.class),
                    r -> r.choices().get(0).message().content());
        } catch (AnalysisFailedException e) {
            if (e.getCause() instanceof org.springframework.web.client.RestClientResponseException http) {
                int code = http.getStatusCode().value();
                if (code == 401 || code == 403) {
                    throw new InvalidSubmissionException(s.provider().label()
                            + " rejected your API key. Check or replace it in Settings.");
                }
                if (code == 404) {
                    throw new InvalidSubmissionException(s.provider().label() + " doesn't know the model \""
                            + s.model() + "\". Fix the model name in Settings or leave it blank.");
                }
            }
            throw e;
        }
    }

    /**
     * Groq's gpt-oss models think at "medium" effort by default; "low" answers
     * a code analysis noticeably faster. Only sent where it's known to be
     * accepted - other providers/models reject or ignore the parameter.
     */
    static String reasoningEffortFor(Settings s) {
        return "groq".equals(s.providerId()) && s.model().startsWith("openai/gpt-oss") ? "low" : null;
    }

    record Settings(String providerId, Provider provider, String key, String model) {
    }

    private static Settings readSettings() {
        HttpServletRequest request = currentRequest();
        String providerId = trimToNull(request.getHeader(PROVIDER_HEADER));
        String key = trimToNull(request.getHeader(KEY_HEADER));
        String model = trimToNull(request.getHeader(MODEL_HEADER));

        if (providerId == null || key == null) {
            throw new InvalidSubmissionException(NO_KEY_MESSAGE);
        }
        Provider provider = PROVIDERS.get(providerId.toLowerCase());
        if (provider == null) {
            throw new InvalidSubmissionException("Unknown AI provider \"" + providerId + "\". Pick one in Settings.");
        }
        if (!KEY_SHAPE.matcher(key).matches()) {
            throw new InvalidSubmissionException("That API key doesn't look valid. Check it in Settings.");
        }
        if (model != null && !MODEL_SHAPE.matcher(model).matches()) {
            throw new InvalidSubmissionException("Invalid model name. Check it in Settings.");
        }
        return new Settings(providerId.toLowerCase(), provider, key, model != null ? model : provider.defaultModel());
    }

    private String currentLabel() {
        String id = trimToNull(currentRequest().getHeader(PROVIDER_HEADER));
        Provider p = id == null ? null : PROVIDERS.get(id.toLowerCase());
        return p == null ? "AI" : p.label();
    }

    private static HttpServletRequest currentRequest() {
        return ((ServletRequestAttributes) RequestContextHolder.currentRequestAttributes()).getRequest();
    }

    private static String trimToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
