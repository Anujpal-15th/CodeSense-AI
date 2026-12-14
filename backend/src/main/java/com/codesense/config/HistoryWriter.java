package com.codesense.config;

import jakarta.annotation.PreDestroy;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

/**
 * Saves history (runs and analyses) after the response has been sent. Each
 * save is several round trips to the remote database, so doing it inline
 * delayed every request, and a database hiccup threw away a result the user
 * had already waited for. One writer thread keeps saves in order; if 200 are
 * already queued (DB outage), new ones are dropped with a warning rather than
 * blocking requests or growing memory without bound.
 */
@Slf4j
@Component
public class HistoryWriter {

    private final ExecutorService executor = new ThreadPoolExecutor(
            1, 1, 0, TimeUnit.MILLISECONDS, new ArrayBlockingQueue<>(200),
            r -> {
                Thread t = new Thread(r, "history-writer");
                t.setDaemon(true);
                return t;
            },
            (r, pool) -> log.warn("History write queue full - dropping one save"));

    public void submit(String what, Runnable save) {
        executor.execute(() -> {
            try {
                save.run();
            } catch (RuntimeException e) {
                log.warn("Failed to save {} history (the user already has the result)", what, e);
            }
        });
    }

    /** Lets queued saves finish on shutdown/redeploy (bounded wait). */
    @PreDestroy
    void flush() throws InterruptedException {
        executor.shutdown();
        executor.awaitTermination(10, TimeUnit.SECONDS);
    }
}
