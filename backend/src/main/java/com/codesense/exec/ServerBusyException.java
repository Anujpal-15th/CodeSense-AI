package com.codesense.exec;

/** All execution slots are in use - mapped to 503 + Retry-After. */
public class ServerBusyException extends RuntimeException {
    public ServerBusyException(String message) {
        super(message);
    }
}
