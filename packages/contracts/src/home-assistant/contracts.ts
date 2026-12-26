import type { ForecastType } from '../config/weatherForecast';

export interface ServiceCommand {
  domain: 'light' | 'switch' | 'input_boolean' | 'scene' | 'script';
  service: 'turn_on' | 'turn_off';
  data: {
    entity_id: string;
    brightness_pct?: number;
    rgb_color?: number[];
    color_temp_kelvin?: number;
  };
}

export interface ClimateCommand {
  domain: 'climate';
  data: {
    entity_id: `climate.${string}`;
    temperature?: number;
    hvac_mode?: string;
    fan_mode?: string;
  };
  service: 'set_temperature' | 'set_hvac_mode' | 'set_fan_mode';
}

export type NapperCommand =
  | {
      domain: 'napper';
      service: 'log_sleep_start' | 'log_bedtime' | 'log_wake_up';
      data: {
        timestamp?: string;
      };
    }
  | {
      domain: 'napper';
      service: 'log_sleep_end';
      data: {
        log_id?: string;
        timestamp?: string;
      };
    }
  | {
      domain: 'napper';
      service: 'update_log';
      data: {
        log_id: string;
        start: string;
        end?: string;
      };
    }
  | {
      domain: 'napper';
      service: 'delete_log';
      data: {
        log_id: string;
      };
    };

export interface HomeAssistantApi {
  getState: (entityId: string) => Promise<unknown>;
  callService: (command: ServiceCommand) => Promise<void>;
  abort: () => void;
}

export interface ClimateApi extends Omit<HomeAssistantApi, 'callService'> {
  callService: (command: ClimateCommand) => Promise<void>;
}

export interface NapperApi {
  callNapper: (command: NapperCommand) => Promise<void>;
  getNapperLogs: () => Promise<unknown>;
}

export interface CatalogApi extends HomeAssistantApi {
  getStates: () => Promise<unknown>;
  getWeatherForecast: (entityId: string, type: ForecastType) => Promise<unknown>;
  callNapper?: (command: NapperCommand) => Promise<void>;
  getNapperLogs?: () => Promise<unknown>;
}
