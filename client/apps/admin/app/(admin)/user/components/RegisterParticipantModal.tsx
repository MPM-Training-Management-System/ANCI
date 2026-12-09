
"use client";

import { useState } from "react";
import { X, UserPlus, Upload, Loader2 } from "lucide-react";

import type { AuthApi } from "@repo/api";
import {
  useRegister,
} from "@/hooks/useRegister";

import type {
  RegisterFormValues,
  RegisterImage,
} from "@/hooks/useRegister";

interface RegisterParticipantModalProps {
  authApi: AuthApi;
  onClose: () => void;
  onSuccess: () => void;
}

const initialValues: RegisterFormValues = {
  firstName: "",
  middleName: "",
  lastName: "",
  address: "",
  birthDate: "",
  gender: "",
  email: "",
  mobileNumber: "",
  password: "",

  highestEducationalAttainment: "",
  educationalStatus: "",
  schoolName: "",
  courseOrDegree: "",
  fieldOfStudy: "",
  yearGraduated: null,

  employmentStatus: "",
  companyName: "",
  jobTitle: "",
  industry: "",
  yearsOfWorkExperience: null,

  validIdType: "",
  validIdNumber: "",

  emergencyContactName: "",
  emergencyContactNumber: "",
  emergencyContactRelationship: "",
};

export function RegisterParticipantModal({
  authApi,
  onClose,
  onSuccess,
}: RegisterParticipantModalProps) {
  const [values, setValues] =
    useState<RegisterFormValues>(initialValues);

  const {
    register,
    isLoading,
    error,
    reset,
  } = useRegister(authApi);

  const updateField = <K extends keyof RegisterFormValues>(
    field: K,
    value: RegisterFormValues[K]
  ) => {
    setValues((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const handleImageChange = (
  event: React.ChangeEvent<HTMLInputElement>,
  field: "profileImage" | "validIdImage"
) => {
  const file = event.target.files?.[0];

  if (!file) return;

  // Validate image type
  if (!file.type.startsWith("image/")) {
    alert("Please select a valid image file.");
    event.target.value = "";
    return;
  }

  // Validate file size (5 MB maximum)
  if (file.size > 5 * 1024 * 1024) {
    alert("Image size must not exceed 5 MB.");
    event.target.value = "";
    return;
  }

  const image: RegisterImage = {
    uri: URL.createObjectURL(file),
    name: file.name,
    type: file.type,
    file, // Actual image file for upload
  };

  updateField(field, image);

  // Allow selecting the same file again
  event.target.value = "";
};
  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    const result = await register({
      ...values,
      googleIdToken: undefined,
    });

    if (result) {
      reset();
      onSuccess();
      onClose();
    }
  };

  const inputClass =
    "h-10 w-full rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-800 outline-none transition focus:border-[#002b5c] focus:ring-2 focus:ring-blue-100";

  const selectClass = inputClass;

  const renderInput = (
    label: string,
    field: keyof RegisterFormValues,
    type = "text",
    required = false
  ) => (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-gray-600">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>

      <input
        type={type}
        required={required}
        value={(values[field] as string) ?? ""}
        onChange={(event) =>
          updateField(
            field,
            event.target.value as RegisterFormValues[typeof field]
          )
        }
        className={inputClass}
      />
    </div>
  );

  const renderSelect = (
    label: string,
    field: keyof RegisterFormValues,
    options: string[],
    required = false
  ) => (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-gray-600">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>

      <select
        required={required}
        value={(values[field] as string) ?? ""}
        onChange={(event) =>
          updateField(
            field,
            event.target.value as RegisterFormValues[typeof field]
          )
        }
        className={selectClass}
      >
        <option value="">Select {label}</option>

        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );

  const renderSection = (
    title: string,
    children: React.ReactNode
  ) => (
    <section className="space-y-4 rounded-xl border border-gray-200 p-4">
      <h3 className="border-b border-gray-100 pb-3 text-sm font-bold text-gray-900">
        {title}
      </h3>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {children}
      </div>
    </section>
  );

  const renderImageUpload = (
    label: string,
    field: "profileImage" | "validIdImage"
  ) => {
    const image = values[field];

    return (
      <div>
        <label className="mb-1.5 block text-xs font-semibold text-gray-600">
          {label}
        </label>

        <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-gray-300 p-3 transition hover:border-[#002b5c] hover:bg-blue-50/40">
          {image ? (
            <img
              src={image.uri}
              alt={label}
              className="h-12 w-12 rounded-lg object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-gray-100">
              <Upload className="h-5 w-5 text-gray-500" />
            </div>
          )}

          <div className="min-w-0">
            <p className="text-xs font-semibold text-gray-700">
              {image ? "Change Image" : "Upload Image"}
            </p>

            <p className="truncate text-[10px] text-gray-400">
              {image?.name || "JPG, PNG or JPEG"}
            </p>
          </div>

          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) =>
              handleImageChange(event, field)
            }
          />
        </label>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px]">
      <div className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

        {/* HEADER */}
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#002b5c]">
              <UserPlus className="h-5 w-5" />
            </div>

            <div>
              <h2 className="text-lg font-bold text-gray-900">
                Register Participant
              </h2>

              <p className="text-xs text-gray-500">
                Create a new participant account.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* FORM */}
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-5 overflow-y-auto p-6">

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* PERSONAL INFORMATION */}
            {renderSection(
              "Personal Information",
              <>
                {renderInput("First Name", "firstName", "text", true)}
                {renderInput("Middle Name", "middleName")}
                {renderInput("Last Name", "lastName", "text", true)}
                {renderInput("Email Address", "email", "email", true)}
                {renderInput("Mobile Number", "mobileNumber", "tel", true)}
                {renderInput("Birth Date", "birthDate", "date", true)}

                {renderSelect(
                  "Gender",
                  "gender",
                  ["Male", "Female", "Other"],
                  true
                )}

                {renderInput("Address", "address", "text", true)}

                {renderInput("Password", "password", "password", true)}

                {renderImageUpload(
                  "Profile Image",
                  "profileImage"
                )}
              </>
            )}

            {/* EDUCATIONAL INFORMATION */}
            {renderSection(
              "Educational Information",
              <>
                {renderSelect(
                  "Highest Educational Attainment",
                  "highestEducationalAttainment",
                  [
                    "Elementary",
                    "High School",
                    "Senior High School",
                    "Vocational",
                    "College",
                    "Postgraduate",
                    "Doctorate",
                  ]
                )}

                {renderSelect(
                  "Educational Status",
                  "educationalStatus",
                  [
                    "Currently Studying",
                    "Graduated",
                    "Undergraduate",
                  ]
                )}

                {renderInput("School Name", "schoolName")}
                {renderInput("Course / Degree", "courseOrDegree")}
                {renderInput("Field of Study", "fieldOfStudy")}

                {renderInput(
                  "Year Graduated",
                  "yearGraduated",
                  "number"
                )}
              </>
            )}

            {/* EMPLOYMENT INFORMATION */}
            {renderSection(
              "Employment Information",
              <>
                {renderSelect(
                  "Employment Status",
                  "employmentStatus",
                  [
                    "Employed",
                    "Self-Employed",
                    "Unemployed",
                    "Student",
                  ]
                )}

                {renderInput("Company Name", "companyName")}
                {renderInput("Job Title", "jobTitle")}
                {renderInput("Industry", "industry")}

                {renderInput(
                  "Years of Work Experience",
                  "yearsOfWorkExperience",
                  "number"
                )}
              </>
            )}

            {/* VALID ID */}
            {renderSection(
              "Valid ID Information",
              <>
                {renderSelect(
                  "Valid ID Type",
                  "validIdType",
                  [
                    "Philippine National ID",
                    "Passport",
                    "Driver's License",
                    "SSS ID",
                    "UMID",
                    "PhilHealth ID",
                    "Voter's ID",
                    "Postal ID",
                    "Other",
                  ]
                )}

                {renderInput("Valid ID Number", "validIdNumber")}

                <div className="sm:col-span-2">
                  {renderImageUpload(
                    "Valid ID Image",
                    "validIdImage"
                  )}
                </div>
              </>
            )}

            {/* EMERGENCY CONTACT */}
            {renderSection(
              "Emergency Contact",
              <>
                {renderInput(
                  "Contact Person Name",
                  "emergencyContactName"
                )}

                {renderInput(
                  "Contact Number",
                  "emergencyContactNumber",
                  "tel"
                )}

                {renderInput(
                  "Relationship",
                  "emergencyContactRelationship"
                )}
              </>
            )}
          </div>

          {/* FOOTER */}
          <div className="flex flex-col-reverse gap-2 border-t border-gray-100 bg-gray-50 px-6 py-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="rounded-lg border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-600 transition hover:bg-gray-100 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isLoading}
              className="flex items-center justify-center gap-2 rounded-lg bg-[#002b5c] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#003b7c] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Registering...
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  Register Participant
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
