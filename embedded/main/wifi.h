#ifndef WIFI_H
#define WIFI_H

#include "esp_err.h"

esp_err_t wifi_init_start(void);
esp_err_t wifi_wait_connected(void);

#endif