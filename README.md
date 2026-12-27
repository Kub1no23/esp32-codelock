# Electronic Code Lock

This is my final graduation project completing my studies at **Smíchov Secondary Technical School (SSPŠ)**  as well as **Student Trainee Center (STC)**.

I chose this project because I wanted to move deeper into low-level programming and learn something new instead of just doing another typical full-stack web app. At the same time, I didn't want the scope to drag on forever, so I aimed for a solid middle ground: writing the display/touch drivers and firmware in **C on an ESP32**, paired with a serverless **Azure Functions** backend. To properly tie everything together and showcase as much of what I've learned as possible, I also added a lightweight web frontend and built a 3D-printed enclosure prototype, stepping slightly outside my original low-level only plan to make the project more complete and well-rounded.

---

## Architecture & Firmware (ESP32)

The device runs on an ESP32 programmed in C (ESP-IDF / FreeRTOS). Instead of relying on high-level libraries, I wrote custom handling for the display and touch controllers (**ILI9341** and **XPT2046** chips).

The input logic on the lock is driven by a **Finite State Machine (FSM)**:

![FSM Diagram](docs/FSM.svg)

---

## Cloud Backend & Web Frontend

The ESP32 communicates with a serverless backend built on **Azure Functions** (with IoT Hub and Cosmos DB). The web interface serves as a direct showcase of how the cloud backend and IoT device communicate in real time.

### Map & Device Selection
On the main page, you can select coordinates on the map where the device is located. Clicking it pops up a menu listing all devices registered at that specific address.

![Frontend Map Showcase](docs/frontend-showcase-1.png)

### Device Control & Logs
Clicking a device opens a modal where you can communicate with the lock directly (if it's online). The status indicator in the top-left corner (green or red dot) sends a fresh status request every time the modal is opened. You can also view basic activity logs - nothing overly bloated, just the core events.

As a nice extra touch, it also uses **in-browser caching** to cut down on unnecessary requests. The whole stack is intentionally built as a lightweight, scalable, and low-cost solution rather than something heavily over-engineered, which is also the main reason I went with serverless Azure Functions.

<p align="center">
  <img src="docs/frontend-showcase-2.png" alt="Frontend Device Modal" />
</p>

---

## Enclosure & Hardware Prototype

To make the project feel more comprehensive and demonstrate skills across different areas (not just code), I designed a custom enclosure in **Autodesk Fusion** and assembled a working physical prototype.

### CAD Model
![Fusion 360 Enclosure Model](docs/fusion.png)

### Physical Prototype
![Physical Prototype Box](docs/box.png)
