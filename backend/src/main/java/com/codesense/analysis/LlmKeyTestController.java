package com.codesense.analysis;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Lets the Settings page check a user's own key before they rely on it: one
 * tiny completion with the X-LLM-* headers. Failures surface exactly like
 * analysis does (400 for a missing/rejected key or bad model, 502 if the
 * provider is unreachable). Shares the analyses rate-limit bucket.
 */
@RestController
@RequiredArgsConstructor
class LlmKeyTestController {

    private final LlmClient llmClient;

    @PostMapping("/api/llm/test")
    Map<String, Object> test() {
        llmClient.completeRaw("You are a connectivity check. Reply with exactly: OK", "ping");
        return Map.of("ok", true);
    }
}
