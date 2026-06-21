"use client";

import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Info } from "lucide-react";
import { useTranslations } from "next-intl";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { useFormContext } from "react-hook-form";
import type { ProjectFormData } from "./project-form-schema";

export { ProjectFormFields };

const RequiredIndicator: React.FC = () => (
  <span className="text-red-500">*</span>
);

const ProjectFormFields: React.FC = () => {
  const t = useTranslations("createProjectForm");
  const form = useFormContext<ProjectFormData>();

  return (
    <div className="flex-1 space-y-4 overflow-y-auto p-4 pl-2">
      {/* Project Full Name */}
      <FormField
        control={form.control}
        name="projectFullName"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              {t("projectFullName")}
              <RequiredIndicator />
            </FormLabel>
            <FormControl>
              <Input placeholder={t("enterProjectName")} {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Project Number */}
      <FormField
        control={form.control}
        name="projectNumber"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("projectNumber")}</FormLabel>
            <FormControl>
              <Input
                placeholder={t("enterProjectNumber")}
                {...field}
                value={field.value ?? ""}
                onChange={(e) => field.onChange(e.target.value)}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Project Display Name */}
      <FormField
        control={form.control}
        name="projectDisplayName"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              {t("projectDisplayName")}
              <RequiredIndicator />
            </FormLabel>
            <FormControl>
              <Input placeholder={t("enterProjectNickname")} {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Client Type */}
      <FormField
        control={form.control}
        name="clientType"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t("clientType")}</FormLabel>
            <FormControl>
              <Input placeholder={t("enterClientType")} {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Address */}
      <FormField
        control={form.control}
        name="address"
        render={({ field }) => (
          <FormItem>
            <FormLabel className="flex items-center justify-between">
              <div>{t("address")}</div>
              <div className="text-sm text-blue-600 hover:text-blue-700">
                {t("enterAddressManually")}
              </div>
            </FormLabel>
            <FormControl>
              <Input placeholder={t("enterLocation")} {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {/* Start date and End date */}
      <div className="grid grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="startDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2">
                {t("startDate")}
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info className="text-muted-foreground h-4 w-4" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{t("startDateTooltip")}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </FormLabel>
              <FormControl>
                <DatePicker
                  selected={field.value ?? null}
                  onChange={(date) => field.onChange(date)}
                  isClearable
                  dateFormat="yyyy-MM-dd"
                  className="border-input focus:ring-ring bg-card w-full rounded-md border p-2 shadow-sm focus:ring-2 focus:outline-none"
                  placeholderText={t("selectStartDate")}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="endDate"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center gap-2">
                {t("endDate")}
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Info className="text-muted-foreground h-4 w-4" />
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{t("endDateTooltip")}</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </FormLabel>
              <FormControl>
                <DatePicker
                  selected={field.value ?? null}
                  onChange={(date) => field.onChange(date)}
                  isClearable
                  dateFormat="yyyy-MM-dd"
                  className="border-input focus:ring-ring bg-card w-full rounded-md border p-2 shadow-sm focus:ring-2 focus:outline-none"
                  placeholderText={t("selectEndDate")}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* Project value */}
      <div className="space-y-2">
        <FormLabel>{t("projectValue")}</FormLabel>
        <div className="flex h-full">
          <FormField
            control={form.control}
            name="projectValue"
            render={({ field }) => (
              <FormItem className="flex-1">
                <FormControl>
                  <Input
                    type="number"
                    placeholder={t("enterValue")}
                    step="0.01"
                    min="0"
                    {...field}
                    onChange={(e) =>
                      field.onChange(
                        e.target.value === ""
                          ? null
                          : parseFloat(e.target.value),
                      )
                    }
                    value={field.value ?? ""}
                    className="rounded-r-none"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="currency"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <SelectTrigger className="!h-10 w-20 rounded-l-none border-l-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="USD">USD</SelectItem>
                      <SelectItem value="EUR">EUR</SelectItem>
                      <SelectItem value="CAD">CAD</SelectItem>
                    </SelectContent>
                  </Select>
                </FormControl>
              </FormItem>
            )}
          />
        </div>
      </div>
    </div>
  );
};
