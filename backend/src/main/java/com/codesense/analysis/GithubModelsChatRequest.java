package com.codesense.analysis;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

/**
 * OpenAI-compatible chat-completions request. {@code reasoningEffort} is only
 * sent when set (omitted from the JSON otherwise), since not every provider
 * or model accepts it.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
record GithubModelsChatRequest(String model, List<GithubModelsMessage> messages,
                               @JsonProperty("reasoning_effort") String reasoningEffort) {

    GithubModelsChatRequest(String model, List<GithubModelsMessage> messages) {
        this(model, messages, null);
    }
}
