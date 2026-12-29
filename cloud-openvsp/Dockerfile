# Multi-Stage Ubuntu 24.04 Cloud Backend: NASA OpenVSP 3.57.1 C++ Python API + VSPAERO + Official SUAVE 2.5.2
# Built automatically on GitHub Actions -> ghcr.io/tl6251013-cpu/suave-openvsp:latest
# Runs smoothly on Render.com Free Tier (512 MB RAM), VPS, or local Docker!

# ==============================================================================
# Stage 1: Builder (Compiles NASA OpenVSP 3.57.1 C++ Headless + Python API)
# ==============================================================================
FROM ubuntu:24.04 AS builder

ENV DEBIAN_FRONTEND=noninteractive \
    LANG=C.UTF-8 \
    LC_ALL=C.UTF-8

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    cmake \
    git \
    swig \
    ca-certificates \
    python3 \
    python3-dev \
    python3-venv \
    python3-pip \
    libxml2-dev \
    libeigen3-dev \
    libcminpack-dev \
    libjpeg-dev \
    zlib1g-dev \
    && rm -rf /var/lib/apt/lists/*

RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:${PATH}"

RUN pip install --no-cache-dir --upgrade pip setuptools wheel && \
    pip install --no-cache-dir "numpy<2" scipy matplotlib scikit-learn

# Compile Official NASA OpenVSP 3.57.1 C++ Headless (Python API `openvsp`/`vsp` + `vspaero`)
ARG OPENVSP_TAG=OpenVSP_3.57.1
RUN git clone --depth 1 --branch "${OPENVSP_TAG}" https://github.com/OpenVSP/OpenVSP.git /tmp/OpenVSP && \
    mkdir -p /tmp/OpenVSP/buildlibs /tmp/OpenVSP/build && \
    cd /tmp/OpenVSP/buildlibs && \
    cmake -DCMAKE_BUILD_TYPE=Release \
          -DVSP_NO_GRAPHICS=TRUE \
          -DVSP_USE_SYSTEM_LIBXML2=TRUE \
          -DVSP_USE_SYSTEM_EIGEN=TRUE \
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
    make -j"$(nproc)" && \
    pip install --no-cache-dir --no-deps --no-build-isolation /tmp/OpenVSP/build/python_pseudo/openvsp && \
    if [ -d /tmp/OpenVSP/build/python_pseudo/openvsp_config ]; then \
        pip install --no-cache-dir --no-deps --no-build-isolation /tmp/OpenVSP/build/python_pseudo/openvsp_config; \
    fi && \
    if [ -d /tmp/OpenVSP/build/python_pseudo/utilities ]; then \
        pip install --no-cache-dir --no-deps --no-build-isolation /tmp/OpenVSP/build/python_pseudo/utilities; \
    fi && \
    mkdir -p /opt/vsp-bin && \
    find /tmp/OpenVSP/build -maxdepth 5 -type f \( -name "vsp" -o -name "vspaero*" \) -executable -exec cp -f {} /opt/vsp-bin/ \; && \
    rm -rf /tmp/OpenVSP

# Install Exact Official SUAVE 2.5.2 (suavecode/SUAVE tag 2.5.2) + Official Vehicles
RUN git clone --depth 1 --branch 2.5.2 https://github.com/suavecode/SUAVE.git /tmp/SUAVE && \
    mkdir -p /opt/suave && \
    cp -r /tmp/SUAVE/trunk/SUAVE /opt/suave/SUAVE && \
    printf "\n# THIS FILE IS GENERATED\nversion = '2.5.2'\n\n" > /opt/suave/SUAVE/version.py && \
    sed -i 's/\[alpha>=(92.0\*Units.deg)\]/alpha>=(92.0*Units.deg)/g' /opt/suave/SUAVE/Methods/Aerodynamics/AERODAS/post_stall_coefficients.py && \
    cp -r /tmp/SUAVE/regression/scripts/Vehicles /opt/suave/Vehicles && \
    touch /opt/suave/Vehicles/__init__.py && \
    rm -rf /tmp/SUAVE

# ==============================================================================
# Stage 2: Slim Runtime Image (fast pull & low memory for Render.com Free Tier)
# ==============================================================================
FROM ubuntu:24.04 AS runtime

LABEL org.opencontainers.image.source="https://github.com/tl6251013-cpu/vscode-windows-web"
LABEL org.opencontainers.image.description="Official NASA OpenVSP 3.57.1 C++ + SUAVE 2.5.2 Cloud Backend for VS Code Windows Web"

ENV DEBIAN_FRONTEND=noninteractive \
    LANG=C.UTF-8 \
    LC_ALL=C.UTF-8 \
    PYTHONUNBUFFERED=1 \
    PUBLIC_BRIDGE=1 \
    PYTHONPATH="/opt/suave:/opt/suave/Vehicles" \
    PATH="/opt/venv/bin:/usr/local/bin:${PATH}"

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    libpython3.12 \
    libxml2 \
    libcminpack1 \
    libjpeg8 \
    libgomp1 \
    zlib1g \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder /opt/venv /opt/venv
COPY --from=builder /opt/suave /opt/suave
COPY --from=builder /opt/vsp-bin/ /usr/local/bin/

RUN pip install --no-cache-dir "setuptools<81" plotly
COPY sitecustomize.py /opt/venv/lib/python3.12/site-packages/sitecustomize.py

WORKDIR /app
COPY suave_bridge.py /app/suave_bridge.py

# Smoke-test OpenVSP C++ + SUAVE 2.5.2 geometry & STL export at build time!
RUN python -c "import openvsp as vsp, SUAVE; print('OpenVSP:', vsp.GetVSPVersion(), '| SUAVE:', SUAVE.__version__); vsp.VSPCheckSetup(); vsp.ClearVSPModel(); wid = vsp.AddGeom('WING'); vsp.Update(); vsp.ExportFile('/tmp/test.stl', vsp.SET_ALL, vsp.EXPORT_STL); import os; assert os.path.getsize('/tmp/test.stl') > 100; os.remove('/tmp/test.stl'); print('OpenVSP C++ STL export OK!')"

RUN useradd -m -u 1000 user && chmod -R a+rX /opt/venv /opt/suave /app
USER user
ENV HOME=/home/user

EXPOSE 7860 10000
CMD ["python", "/app/suave_bridge.py", "--host", "0.0.0.0"]
