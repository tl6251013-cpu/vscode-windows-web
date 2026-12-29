# Official Ubuntu 24.04 Cloud Backend: NASA OpenVSP C++ Python API + VSPAERO + Official SUAVE 2.5.2
# Ready for 1-click deployment on Hugging Face Spaces (Docker, port 7860) or any VPS!

FROM ubuntu:24.04

ENV DEBIAN_FRONTEND=noninteractive \
    PYTHONUNBUFFERED=1 \
    PORT=7860 \
    PUBLIC_BRIDGE=1

# 1. System build & runtime dependencies (from official OpenVSP/OpenVSP Ubuntu 24.04 CI)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    cmake \
    git \
    swig \
    ca-certificates \
    curl \
    python3 \
    python3-dev \
    python3-venv \
    python3-pip \
    libxml2-dev \
    libglm-dev \
    libcminpack-dev \
    libjpeg-dev \
    zlib1g-dev \
    && rm -rf /var/lib/apt/lists/*

# 2. Isolated Python virtual environment matching system Python 3.12
RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:${PATH}"

RUN pip install --no-cache-dir --upgrade pip setuptools wheel && \
    pip install --no-cache-dir "numpy<2" scipy matplotlib scikit-learn

# 3. Compile Official NASA OpenVSP C++ Headless (Python API `openvsp`/`vsp` + `vspaero` + `vsp`)
ARG OPENVSP_TAG=OpenVSP_3.42.3
RUN git clone --depth 1 --branch "${OPENVSP_TAG}" https://github.com/OpenVSP/OpenVSP.git /tmp/OpenVSP && \
    mkdir -p /tmp/OpenVSP/buildlibs /tmp/OpenVSP/build && \
    cd /tmp/OpenVSP/buildlibs && \
    cmake -DCMAKE_BUILD_TYPE=Release \
          -DVSP_NO_GRAPHICS=TRUE \
          -DVSP_USE_SYSTEM_LIBXML2=TRUE \
          -DVSP_USE_SYSTEM_GLM=TRUE \
          -DVSP_USE_SYSTEM_CMINPACK=TRUE \
          ../Libraries && \
    make -j"$(nproc)" && \
    cd /tmp/OpenVSP/build && \
    cmake -DCMAKE_BUILD_TYPE=Release \
          -DVSP_NO_GRAPHICS=TRUE \
          -DVSP_NO_PYDOC=TRUE \
          -DVSP_LIBRARY_PATH=/tmp/OpenVSP/buildlibs \
          -DPython3_EXECUTABLE=/opt/venv/bin/python \
          ../src && \
    make -j"$(nproc)" pyvsp vsp vspaero && \
    pip install --no-cache-dir --no-deps --no-build-isolation /tmp/OpenVSP/build/python_api/python_pseudo/openvsp && \
    cp -f /tmp/OpenVSP/build/vsp/vsp /usr/local/bin/vsp 2>/dev/null || true && \
    find /tmp/OpenVSP/build -maxdepth 4 -type f -name "vspaero*" -executable -exec cp -f {} /usr/local/bin/ \; && \
    rm -rf /tmp/OpenVSP

# 4. Install Exact Official SUAVE 2.5.2 (suavecode/SUAVE tag 2.5.2) + Official Reference Vehicles
RUN git clone --depth 1 --branch 2.5.2 https://github.com/suavecode/SUAVE.git /tmp/SUAVE && \
    mkdir -p /opt/suave && \
    cp -r /tmp/SUAVE/trunk/SUAVE /opt/suave/SUAVE && \
    printf "\n# THIS FILE IS GENERATED\nversion = '2.5.2'\n\n" > /opt/suave/SUAVE/version.py && \
    sed -i 's/\[alpha>=(92.0\*Units.deg)\]/alpha>=(92.0*Units.deg)/g' /opt/suave/SUAVE/Methods/Aerodynamics/AERODAS/post_stall_coefficients.py && \
    cp -r /tmp/SUAVE/regression/scripts/Vehicles /opt/suave/Vehicles && \
    touch /opt/suave/Vehicles/__init__.py && \
    rm -rf /tmp/SUAVE

ENV PYTHONPATH="/opt/suave:/opt/suave/Vehicles"

# Verify OpenVSP C++ + SUAVE 2.5.2 at build time
RUN python -c "import openvsp as vsp, SUAVE; print('OpenVSP:', vsp.GetVSPVersion(), '| SUAVE:', SUAVE.__version__)"

# 5. Copy Bridge Server & launch on port 7860 (Hugging Face Spaces standard)
WORKDIR /app
COPY suave_bridge.py /app/suave_bridge.py

EXPOSE 7860
CMD ["python", "/app/suave_bridge.py", "--host", "0.0.0.0", "--port", "7860"]
