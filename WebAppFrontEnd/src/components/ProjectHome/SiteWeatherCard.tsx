import { ChevronDown, CloudSun } from "lucide-react";
import { useTranslations } from "next-intl";

type SiteWeatherCardProps = {
  weatherType: string;
  highTemperature: number;
  lowTemperature: number;
  wind: number;
  windDirection: string;
  humidity: number;
  precipitation: number;
};

function SiteWeatherCard({
  weatherType,
  highTemperature,
  lowTemperature,
  wind,
  windDirection,
  humidity,
  precipitation,
}: SiteWeatherCardProps) {
  const t = useTranslations();
  return (
    <div className="flex flex-col flex-1 bg-white px-6 borer-1 border-slate-100 shadow-md rounded-md w-full">
      <div className="border-b border-slate-200 py-6 gap-[10px]">
        <h2 className="font-primary font-semibold text-lg leading-tight tracking-normal align-middle">
          {t("siteWeather")}
        </h2>
      </div>
      <div className="flex flex-col gap-4 py-4 border-b border-slate-200">
        <div className="flex justify-between">
          <div className="flex gap-4 items-center">
            <div>
              {/* change to work for all weather types */}
              <CloudSun className="w-8 h-8" />
            </div>
            <div className="flex flex-col justify-center items-start gap-2">
              <h3 className="font-geist font-semibold text-base leading-tight text-gray-700">
                {/* change to work (and be able to translate) for all weather types */}
                {weatherType}
              </h3>

              {/* change units with locale */}
              <p className="font-geist font-normal text-xs leading-4 text-gray-600">
                {t("highTemperature", { value: highTemperature })}
              </p>
              <p className="font-geist font-normal text-xs leading-4 text-gray-600">
                {t("lowTemperature", { value: lowTemperature })}
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex flex-col justify-center items-start gap-2">
              <div className="font-geist font-normal text-xs leading-4 text-gray-600">
                {t("wind", { value: wind, direction: windDirection })}
              </div>
              <div className="font-geist font-normal text-xs leading-4 text-gray-600">
                {t("humidity", { value: humidity })}
              </div>
              {/* change units with locale */}
              <div className="font-geist font-normal text-xs leading-4 text-gray-600">
                {t("precipitation", { value: precipitation })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add functionality */}
      <div className="py-6">
        <div className="gap-2 items-center flex text-[#0076BA] font-primary font-normal text-sm leading-tight tracking-normal align-middle">
          {t("showMore")}
          <ChevronDown className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

export default SiteWeatherCard;
