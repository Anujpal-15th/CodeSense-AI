package com.codesense.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;

/**
 * Deletes analyses and runs older than {@code history.retention-days} once a
 * day, so stored traces can't grow until the free Neon tier is full (after
 * which every save would fail). 0 (the default) disables it.
 */
@Slf4j
@Component
class HistoryRetentionJob {

    private final JdbcTemplate jdbc;
    private final int retentionDays;

    HistoryRetentionJob(JdbcTemplate jdbc, @Value("${history.retention-days:0}") int retentionDays) {
        this.jdbc = jdbc;
        this.retentionDays = retentionDays;
    }

    @Scheduled(cron = "${history.retention-cron:0 30 3 * * *}")
    @Transactional
    public void purgeOldHistory() {
        if (retentionDays <= 0) {
            return;
        }
        Timestamp cutoff = Timestamp.from(Instant.now().minus(Duration.ofDays(retentionDays)));
        // Child rows first: the collection tables' FKs have no ON DELETE CASCADE.
        for (String child : new String[] {"analysis_bugs", "analysis_edge_cases", "analysis_learning_tips"}) {
            jdbc.update("DELETE FROM " + child
                    + " WHERE analysis_id IN (SELECT id FROM analysis WHERE created_at < ?)", cutoff);
        }
        int analyses = jdbc.update("DELETE FROM analysis WHERE created_at < ?", cutoff);
        int runs = jdbc.update("DELETE FROM execution_history WHERE created_at < ?", cutoff);
        log.info("History retention: deleted {} analyses and {} runs older than {} days", analyses, runs, retentionDays);
    }
}
