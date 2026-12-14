FROM eclipse-temurin:17-jre

# python3: the Python execution path runs tracer.py in this same image via
# `docker run --entrypoint python3` (PythonExecutionHandler). Installed before
# dropping to the sandbox user. Debian-based (not alpine) so it builds on
# both amd64 and arm64 hosts - the alpine tag has no arm64 variant.
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --no-create-home --shell /usr/sbin/nologin sandbox
USER sandbox
WORKDIR /work

ENTRYPOINT ["java"]
