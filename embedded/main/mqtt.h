#ifndef MQTT_H
#define MQTT_H

#include <stdint.h>
#include <stdbool.h>
#include "display.h"

typedef enum
{
    STATE_IDLE,
    STATE_WAITING_FOR_CLOUD,
    STATE_UNLOCKED,
    STATE_REJECTED
} lock_state_t;

typedef enum
{
    dev_status = 0,
    dev_reboot = 2,
    lock_open = 1,
} direct_method_t;

void mqtt_app_start(ili9341_t *dev);
void send_pin_to_cloud(const char *pin);
void mqtt_check_timeout(ili9341_t *dev);
lock_state_t get_lock_state(void);

#endif