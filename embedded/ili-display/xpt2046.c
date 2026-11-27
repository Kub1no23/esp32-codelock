#include "display.h"

static uint16_t xpt2046_read_channel(spi_device_handle_t touch_spi, uint8_t cmd)
{
    uint8_t tx_data[3] = {cmd, 0x00, 0x00};
    uint8_t rx_data[3] = {0};

    esp_err_t ret = spi_device_polling_transmit(touch_spi, &(spi_transaction_t){
                                                               .length = 8 * 3,
                                                               .tx_buffer = tx_data,
                                                               .rx_buffer = rx_data,
                                                           });
    if (ret != ESP_OK)
    {
        return 0;
    }

    uint16_t raw_val = ((rx_data[1] << 8) | rx_data[2]) >> 3;
    return raw_val & 0x0FFF;
}

bool xpt2046_touch_read_raw(ili9341_t *dev, uint16_t *out_raw_x, uint16_t *out_raw_y)
{
    if (gpio_get_level(dev->pin_irq) != 0)
    {
        return false;
    }

    uint32_t sum_x = 0;
    uint32_t sum_y = 0;
    const int samples = 4;

    for (int i = 0; i < samples; i++)
    {
        sum_x += xpt2046_read_channel(dev->touch_spi, XPT2046_CMD_READ_X); // X axis
        sum_y += xpt2046_read_channel(dev->touch_spi, XPT2046_CMD_READ_Y); // Y axis
    }

    *out_raw_x = sum_x / samples;
    *out_raw_y = sum_y / samples;

    return true;
}