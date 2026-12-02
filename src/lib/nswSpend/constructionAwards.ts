/**
 * Construction contracts disclosed on buy.nsw, category Construction.
 * Taken from notice reports on 2 December 2026.
 * Kept when the contract was still open on 1 July 2026 and the
 * disclosed value is at least $1 million. Later amendments replace
 * earlier ones. Operate-and-maintain packages, design-only work and
 * maintenance agreements are left out.
 * Amounts are $ million, including GST, for the whole contract.
 * They are not the 2026–27 capital spend.
 */

export type AwardedContract = {
  name: string;
  /** Whole contract, $ million, one decimal, including GST. */
  amount: number;
};

export type AwardedCompany = {
  name: string;
  amount: number;
  contracts: AwardedContract[];
};

export const CONSTRUCTION_AWARD_NOTE =
  "Construction contracts disclosed on buy.nsw that were still open on 1 July 2026 and worth at least $1 million. The amount is the whole contract, including GST. It is not added into the capital line above.";

export const CONSTRUCTION_AWARDS: Record<string, AwardedCompany[]> = 
{
  "Transport": [
    {
      "name": "Gamuda Engineering Pty Ltd",
      "amount": 4282.2,
      "contracts": [
        {
          "name": "Sydney Metro West - Stations Package West Station Contract",
          "amount": 3136.7
        },
        {
          "name": "Design and construction for Western tunnelling",
          "amount": 1122.1
        },
        {
          "name": "Parramatta station integrated station development",
          "amount": 23.4
        }
      ]
    },
    {
      "name": "CTP-AFJV",
      "amount": 2398.4,
      "contracts": [
        {
          "name": "Central Tunneling Works and Construction Package",
          "amount": 2398.4
        }
      ]
    },
    {
      "name": "CPB Contractors Pty Limited & Ghella Pty Ltd & John Holland Pty Ltd",
      "amount": 2149.3,
      "contracts": [
        {
          "name": "Sydney Metro West - Eastern Tunnelling Package",
          "amount": 2149.3
        }
      ]
    },
    {
      "name": "WCX State Works Contractor Pty Ltd",
      "amount": 1793.7,
      "contracts": [
        {
          "name": "Main Tunnel State Works",
          "amount": 1793.7
        }
      ]
    },
    {
      "name": "Lendlease Construction Pty Limited",
      "amount": 1653.3,
      "contracts": [
        {
          "name": "Hunter Street Integrated Station",
          "amount": 1653.3
        }
      ]
    },
    {
      "name": "CPB Contractors Pty Limited and Downer EDI Works Pty Ltd JV",
      "amount": 1303.8,
      "contracts": [
        {
          "name": "Parramatta Light Rail - Infrastructure Works",
          "amount": 1303.8
        }
      ]
    },
    {
      "name": "FCC Construction Australia Pty Ltd",
      "amount": 856.1,
      "contracts": [
        {
          "name": "Olympic Park station development",
          "amount": 856.1
        }
      ]
    },
    {
      "name": "Macquarie Group Limited",
      "amount": 753.7,
      "contracts": [
        {
          "name": "Martin Place Metro Station Project",
          "amount": 753.7
        }
      ]
    },
    {
      "name": "A.W.Edwards Pty Ltd",
      "amount": 672.7,
      "contracts": [
        {
          "name": "Crows Nest Metro Station",
          "amount": 672.7
        }
      ]
    },
    {
      "name": "John Holland Pty Ltd",
      "amount": 383.4,
      "contracts": [
        {
          "name": "PLR Stage 2: Enabling Works Contract",
          "amount": 383.4
        }
      ]
    },
    {
      "name": "John Holland & Laing O'Rouke",
      "amount": 275.7,
      "contracts": [
        {
          "name": "South West Metro Conversion and Station Works",
          "amount": 275.7
        }
      ]
    },
    {
      "name": "Degnan (NSW) Pty Ltd",
      "amount": 90.7,
      "contracts": [
        {
          "name": "Design and Construction Services",
          "amount": 46.2
        },
        {
          "name": "Lewisham Station Upgrade – Design and Constructions Works",
          "amount": 44.5
        }
      ]
    },
    {
      "name": "Quickway Constructions Pty Ltd",
      "amount": 57.0,
      "contracts": [
        {
          "name": "Power Enabling Works - Sydney Metro West Project",
          "amount": 57.0
        }
      ]
    },
    {
      "name": "Stephen Edwards Constructions Pty Ltd",
      "amount": 49.4,
      "contracts": [
        {
          "name": "Design and Construction Works",
          "amount": 24.7
        },
        {
          "name": "Cockle Creek Station Upgrade – Design and Construction Works",
          "amount": 24.7
        }
      ]
    },
    {
      "name": "Arenco (NSW) Pty Limited",
      "amount": 30.8,
      "contracts": [
        {
          "name": "Macquarie Fields Station upgrade",
          "amount": 30.8
        }
      ]
    },
    {
      "name": "Gartner-Rose Pty Ltd",
      "amount": 21.8,
      "contracts": [
        {
          "name": "Design and construction of Bardwell Park Station upgrades project",
          "amount": 21.8
        }
      ]
    },
    {
      "name": "Shape Australia Pty Limited",
      "amount": 6.0,
      "contracts": [
        {
          "name": "Construction of incident response facility at Western Sydney Airport",
          "amount": 6.0
        }
      ]
    },
    {
      "name": "Australian Rail Track Corporation Limited",
      "amount": 5.9,
      "contracts": [
        {
          "name": "Infrastructure Constructions - Marrickville and Belmore",
          "amount": 5.9
        }
      ]
    },
    {
      "name": "GHD Pty Ltd",
      "amount": 3.0,
      "contracts": [
        {
          "name": "Avoca Drive upgrade at Kincumber",
          "amount": 3.0
        }
      ]
    },
    {
      "name": "ECP Polyurethanes",
      "amount": 2.3,
      "contracts": [
        {
          "name": "Replacement of jet pump pipework at Tweed Sand bypassing project",
          "amount": 2.3
        }
      ]
    },
    {
      "name": "JXB Projects Pty Limited",
      "amount": 1.4,
      "contracts": [
        {
          "name": "Roof replacement at Eveleigh Transport Management Centre",
          "amount": 1.4
        }
      ]
    }
  ],
  "Health": [
    {
      "name": "Richard Crookes Constructions Pty Ltd",
      "amount": 864.8,
      "contracts": [
        {
          "name": "Cumberland West Mental Health Services Relocation Main Works",
          "amount": 406.5
        },
        {
          "name": "Grafton Base Hospital Redevelopment – Main Works Package",
          "amount": 159.8
        },
        {
          "name": "Maitland Mental Health Rehabilitation Project – DF&C Main Works Contractor",
          "amount": 101.5
        },
        {
          "name": "Cowra Hospital Redevelopment Main Works",
          "amount": 93.4
        },
        {
          "name": "Temora Hospital Redevelopment - Main Works Head Contractor",
          "amount": 74.8
        },
        {
          "name": "Muswellbrook Hospital Redevelopment Stage 3 - Project Works",
          "amount": 28.8
        }
      ]
    },
    {
      "name": "CPB Contractors Pty Limited",
      "amount": 658.6,
      "contracts": [
        {
          "name": "Royal Prince Alfred Hospital Redevelopment Stage 1 - Main Works",
          "amount": 658.6
        }
      ]
    },
    {
      "name": "Watpac Construction Pty Ltd",
      "amount": 548.7,
      "contracts": [
        {
          "name": "New Shellharbour Hospital - Main Works Construction",
          "amount": 548.7
        }
      ]
    },
    {
      "name": "A.W. Edwards Pty Ltd",
      "amount": 444.9,
      "contracts": [
        {
          "name": "Ryde Hospital Redevelopment Main Works",
          "amount": 444.9
        }
      ]
    },
    {
      "name": "CPB Contractors Pty Limited & Hansen Yuncken Pty Ltd",
      "amount": 396.8,
      "contracts": [
        {
          "name": "Albury Hospital Main Works - Clinical Services Building",
          "amount": 396.8
        }
      ]
    },
    {
      "name": "Hansen Yuncken Pty Ltd",
      "amount": 222.9,
      "contracts": [
        {
          "name": "Lower Mid North Coast - Manning Base Hospital Redevelopment Stage 2 – Main Works",
          "amount": 127.6
        },
        {
          "name": "Cessnock Hospital Redevelopment Main Works Contractor",
          "amount": 95.3
        }
      ]
    },
    {
      "name": "ICON SI (Aust) Pty Ltd",
      "amount": 154.2,
      "contracts": [
        {
          "name": "Bathurst Hospital Redevelopment – Main Works Contractor",
          "amount": 154.2
        }
      ]
    },
    {
      "name": "FDC Construction (NSW) Pty Limited",
      "amount": 43.4,
      "contracts": [
        {
          "name": "MOUNT DRUITT HOSPITAL – ADDITIONAL BEDS PROJECT",
          "amount": 43.4
        }
      ]
    },
    {
      "name": "Brodyn Pty Ltd",
      "amount": 36.4,
      "contracts": [
        {
          "name": "Glen Innes Hospital Redevelopment - Main Works Contractor",
          "amount": 31.4
        },
        {
          "name": "Canterbury Hospital Redevelopment Early Works Contract",
          "amount": 5.0
        }
      ]
    },
    {
      "name": "Hindmarsh Construction Australia Pty Ltd",
      "amount": 28.5,
      "contracts": [
        {
          "name": "Fairfield Hospital Redevelopment - Early Works Package 2",
          "amount": 28.5
        }
      ]
    },
    {
      "name": "Lipman Pty Ltd",
      "amount": 27.2,
      "contracts": [
        {
          "name": "NSWAIP – DF&C - Construction Bundle 2 - Ambulance Stations - Caves Beach, Gateshead and Lisarow",
          "amount": 27.2
        }
      ]
    },
    {
      "name": "Lendlease Construction Pty Limited",
      "amount": 24.2,
      "contracts": [
        {
          "name": "Rouse Hill Hospital – Early Works (EW)",
          "amount": 24.2
        }
      ]
    },
    {
      "name": "Multiplex Constructions Pty Ltd",
      "amount": 23.7,
      "contracts": [
        {
          "name": "New Bankstown Hospital – Main Works ECI Contractor",
          "amount": 23.7
        }
      ]
    },
    {
      "name": "Taylor Construction Group Pty Ltd",
      "amount": 21.3,
      "contracts": [
        {
          "name": "NSWAIP – DF&C - Construction Bundle 3 - Ambulance Stations - Macquarie Park and Berowra",
          "amount": 21.3
        }
      ]
    },
    {
      "name": "Mettle NSW Pty Ltd",
      "amount": 13.2,
      "contracts": [
        {
          "name": "NSWAIP – DF&C - Construction Bundle 1 - Ambulance Stations - Sth Windsor & Oran Park",
          "amount": 13.2
        }
      ]
    },
    {
      "name": "North Construction & Building Pty Ltd",
      "amount": 11.4,
      "contracts": [
        {
          "name": "World Class End of Life Program Tamworth – Main Works",
          "amount": 11.4
        }
      ]
    },
    {
      "name": "Monarch Building Solutions Pty Ltd",
      "amount": 10.3,
      "contracts": [
        {
          "name": "Batemans Bay Health One - Community Health Design and Construction works",
          "amount": 10.3
        }
      ]
    },
    {
      "name": "Hines Constructions Pty Limited",
      "amount": 8.5,
      "contracts": [
        {
          "name": "NSWA Station Jindabyne Design Finalisation and Construction",
          "amount": 8.5
        }
      ]
    },
    {
      "name": "Johnstaff Projects Pty Ltd",
      "amount": 4.4,
      "contracts": [
        {
          "name": "Wollongong Project",
          "amount": 4.4
        }
      ]
    },
    {
      "name": "Tonkin Consulting Pty Ltd",
      "amount": 1.1,
      "contracts": [
        {
          "name": "Finley and Temora Hospital Redevelopments - Civil and Structural Services",
          "amount": 1.1
        }
      ]
    }
  ],
  "Education": [
    {
      "name": "Richard Crookes Constructions Pty Limited",
      "amount": 919.7,
      "contracts": [
        {
          "name": "Melonba Education Campus: Main Works Offer",
          "amount": 224.6
        },
        {
          "name": "Contractor engagement is for the delivery of 2 new high schools (HS) with 51 teaching spaces including 3…",
          "amount": 207.8
        },
        {
          "name": "Box Hill Public School and High School - Design Finalisation and Construction Contractor",
          "amount": 182.8
        },
        {
          "name": "Greater Western Sydney Cluster",
          "amount": 95.6
        },
        {
          "name": "Edmondson Park High School - Design and Construct Main Works Contractor",
          "amount": 95.5
        },
        {
          "name": "Concord High School - Main Works",
          "amount": 56.3
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.4 Newcastle / NSW Mid North -…",
          "amount": 5.2
        },
        {
          "name": "100 Public Preschool Program DF&C for 40 preschools in Sydney West and Metro-Woodland Road PS",
          "amount": 4.6
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.4 Newcastle / NSW Mid North -… (2)",
          "amount": 4.3
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.4 Newcastle / NSW Mid North -… (3)",
          "amount": 4.3
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.4 Newcastle / NSW Mid North -… (4)",
          "amount": 4.3
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.4 Newcastle / NSW Mid North -… (5)",
          "amount": 4.3
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.4 Newcastle / NSW Mid North -… (6)",
          "amount": 4.3
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.4 Newcastle / NSW Mid North -… (7)",
          "amount": 4.3
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.4 Newcastle / NSW Mid North -… (8)",
          "amount": 4.3
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.4 Newcastle / NSW Mid North -… (9)",
          "amount": 4.3
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.4 Newcastle / NSW Mid North -… (10)",
          "amount": 4.3
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.4 Newcastle / NSW Mid North -… (11)",
          "amount": 4.3
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.4 Newcastle / NSW Mid North -… (12)",
          "amount": 4.3
        }
      ]
    },
    {
      "name": "Hansen Yuncken Pty Ltd",
      "amount": 712.6,
      "contracts": [
        {
          "name": "Macquarie Park New High School - Design Finalisation and Construction - Main Works Contractor",
          "amount": 225.5
        },
        {
          "name": "Liverpool Boys and Girls New High School – Design Finalisation and Construction Contractor",
          "amount": 186.2
        },
        {
          "name": "Jindabyne Education Campus (New HS and New PS) - Main Works",
          "amount": 149.1
        },
        {
          "name": "Head Contractor, Design & Construction Services for Upgrade of Newcastle Education Campus",
          "amount": 76.3
        },
        {
          "name": "Medowie New High School – Design Finalisation and Construction",
          "amount": 75.5
        }
      ]
    },
    {
      "name": "ADCO Constructions Pty Ltd",
      "amount": 521.5,
      "contracts": [
        {
          "name": "Austral and Leppington Public Schools (Stages 1&2) - Design & Construct Main Construction Works",
          "amount": 183.2
        },
        {
          "name": "Wilton Public School and Pre-School (inc.",
          "amount": 98.1
        },
        {
          "name": "New Wilton High School – Stage 2 – Main Works",
          "amount": 76.7
        },
        {
          "name": "Condell Park High School Main Works Construction",
          "amount": 61.0
        },
        {
          "name": "New Primary School in Calderwood - Design Finalisation and Construct Main Works Contractor",
          "amount": 53.4
        },
        {
          "name": "Sir Joseph Banks High School Main Works Construction",
          "amount": 49.1
        }
      ]
    },
    {
      "name": "Lipman Pty Ltd",
      "amount": 437.0,
      "contracts": [
        {
          "name": "Willyama High School - Main Works Design and Construct Contractor",
          "amount": 122.8
        },
        {
          "name": "New Melrose Park High School Main Works Contract",
          "amount": 64.7
        },
        {
          "name": "The Ponds High School Upgrade – Design and Construct",
          "amount": 60.6
        },
        {
          "name": "Nirimba Fields New Primary School - Main Works Contractor",
          "amount": 52.4
        },
        {
          "name": "Girraween Public School - Main Works Construction",
          "amount": 49.3
        },
        {
          "name": "Thornton Public School Upgrade – Design Finalisation and Construction",
          "amount": 29.8
        },
        {
          "name": "Schofields Public School Upgrade Main Works Design & Construction",
          "amount": 23.1
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.3 NSW Far North Tacking Point PS",
          "amount": 6.3
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.3 NSW Far North Warialda PS",
          "amount": 5.6
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.3 NSW Far North Hillvue PS",
          "amount": 5.6
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.3 NSW Far North Moorland PS",
          "amount": 5.6
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.3 NSW Far North Bowraville…",
          "amount": 5.6
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No.3 NSW Far North Wollongbar PS",
          "amount": 5.6
        }
      ]
    },
    {
      "name": "Taylor Construction Group Pty Ltd",
      "amount": 411.7,
      "contracts": [
        {
          "name": "Schofield Tallawong High School – Design Finalisation and Construction",
          "amount": 114.8
        },
        {
          "name": "Jordan Springs High School – Design Finalisation and Construction",
          "amount": 99.7
        },
        {
          "name": "Midtown Macquaire Park new PPS Design and Construct",
          "amount": 67.2
        },
        {
          "name": "Emerald Hills Primary School - Main Works",
          "amount": 65.8
        },
        {
          "name": "Melrose Park Public School - Design and Construct Main Works Contractor",
          "amount": 64.2
        }
      ]
    },
    {
      "name": "Hindmarsh Construction Australia Pty Ltd",
      "amount": 393.7,
      "contracts": [
        {
          "name": "New high school for Bungendore – Design Finalisation and Construction Contractor",
          "amount": 102.5
        },
        {
          "name": "Design Document & Construct for Lindfield Learning Village Stage 2",
          "amount": 91.7
        },
        {
          "name": "New Googong Public School – Main Works Contractor",
          "amount": 72.0
        },
        {
          "name": "Googong High School - Main Works Design Finalisation and Construction Contractor",
          "amount": 68.3
        },
        {
          "name": "Gables new Primary School Main Works Contractor",
          "amount": 59.2
        }
      ]
    },
    {
      "name": "J Hutchinson Pty Ltd",
      "amount": 248.4,
      "contracts": [
        {
          "name": "Richmond River High Campus (RRHC) – Main Works Contractor",
          "amount": 194.2
        },
        {
          "name": "Jerrabomberra High School (Stage 2) - Design Finalisation and Construction",
          "amount": 37.1
        },
        {
          "name": "Murwillumbah East Public School Upgrade",
          "amount": 17.1
        }
      ]
    },
    {
      "name": "Patterson Building Group Pty Limited",
      "amount": 173.4,
      "contracts": [
        {
          "name": "Worrigee New Primary School – Main Works Design Finalisation and Construction",
          "amount": 41.7
        },
        {
          "name": "Bomaderry High School Upgrade Main Works",
          "amount": 24.7
        },
        {
          "name": "Nowra East PS - Main Works",
          "amount": 19.3
        },
        {
          "name": "Vincentia High School Upgrade (Main Works)",
          "amount": 15.7
        },
        {
          "name": "Orana Heights Public School - Design and Construction",
          "amount": 11.1
        },
        {
          "name": "Oatlands and Melonba Public Preschools – Design Finalisation and Construction",
          "amount": 10.2
        },
        {
          "name": "Denison College of Secondary Education, Kelso Campus (DCSE) - Design and Construction",
          "amount": 9.7
        },
        {
          "name": "New Nowra Public Preschool - Design Finalisation and Construction",
          "amount": 7.2
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction - Stream No.1 - Illawarra/ Shoalhaven…",
          "amount": 4.7
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction - Stream No.1 - Illawarra / Shoalhaven…",
          "amount": 4.6
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction - Stream No.1 - Illawarra/ Shoalhaven… (2)",
          "amount": 4.1
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction - Stream No.1 - Illawarra/ Shoalhaven… (3)",
          "amount": 4.1
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction - Stream No.1 - Illawarra/ Shoalhaven… (4)",
          "amount": 4.1
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction - Stream No.1 - Illawarra/ Shoalhaven… (5)",
          "amount": 4.1
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction - Stream No.1 - Illawarra/ Shoalhaven… (6)",
          "amount": 4.1
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction - Stream No.1 - Illawarra/ Shoalhaven… (7)",
          "amount": 4.0
        }
      ]
    },
    {
      "name": "Stephen Edwards Constructions Pty Ltd",
      "amount": 135.2,
      "contracts": [
        {
          "name": "Hurlstone Agricultural HS - Main Works",
          "amount": 52.9
        },
        {
          "name": "Kogarah Public School - Design Finalisation and Construct Works",
          "amount": 26.6
        },
        {
          "name": "Orange Grove Public School – Design Finalisation and Construction",
          "amount": 21.1
        },
        {
          "name": "Randwick High School Upgrade – Design and Construct Main Works Contractor",
          "amount": 20.5
        },
        {
          "name": "Greenway Park Public School Upgrade and New Greenway Park Public Preschool - Main Works Contracto",
          "amount": 14.1
        }
      ]
    },
    {
      "name": "Kane Constructions Pty Ltd",
      "amount": 112.2,
      "contracts": [
        {
          "name": "Birrong Boys High School and Birrong Girls High School Main Works Design Finalisation and Construct",
          "amount": 68.0
        },
        {
          "name": "Schofields Primary SCG - East, Grantham Farm Public School",
          "amount": 44.2
        }
      ]
    },
    {
      "name": "Colin Joss & Co Pty Limited",
      "amount": 91.3,
      "contracts": [
        {
          "name": "Albury Thurgoona New PS - Main Works Contractor",
          "amount": 46.8
        },
        {
          "name": "Ulladulla High School and Ulladulla Public School Upgrades (Main Works)",
          "amount": 30.9
        },
        {
          "name": "Parkview Public School - Main Works Contract",
          "amount": 10.1
        },
        {
          "name": "Ulladulla High School - Food Tech, Stem, Music and Café Upgrades",
          "amount": 1.9
        },
        {
          "name": "James Fallon High School - Electrical Upgrade & Engagement Centre",
          "amount": 1.6
        }
      ]
    },
    {
      "name": "Grindley Construction Pty Limited",
      "amount": 73.6,
      "contracts": [
        {
          "name": "Wentworth Point Public School - Stage 2 - Main Works",
          "amount": 29.6
        },
        {
          "name": "Neutral Bay Public School - Design and Construct",
          "amount": 29.2
        },
        {
          "name": "Northern Beaches Secondary College - Freshwater Campus - D&C Contractor",
          "amount": 14.8
        }
      ]
    },
    {
      "name": "A.W. Edwards Pty Ltd",
      "amount": 64.3,
      "contracts": [
        {
          "name": "Gillieston Redevelopment Design Finalisation and Construct Contract",
          "amount": 64.3
        }
      ]
    },
    {
      "name": "Zauner Construction Pty Limited",
      "amount": 61.1,
      "contracts": [
        {
          "name": "Main Work Construction- Murrumbidgee Regional High School- Stage 2",
          "amount": 20.3
        },
        {
          "name": "Milton Public School Upgrade (Main Works)",
          "amount": 13.5
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No 2 NSW South (Boorowa Preschool)",
          "amount": 3.9
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No 2 NSW South (Queanbeyan East…",
          "amount": 3.9
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No 2 NSW South (Queanbeyan South…",
          "amount": 3.9
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No 6 NSW Far South Leeton PS",
          "amount": 3.9
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No 6 NSW Far South Hanwood PS",
          "amount": 3.9
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No 6 NSW Far South Beelbangara PS",
          "amount": 3.9
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No 6 NSW Far South Deniliquin…",
          "amount": 3.9
        }
      ]
    },
    {
      "name": "ICON SI (Aust) Pty Ltd",
      "amount": 53.2,
      "contracts": [
        {
          "name": "Lennox Head Public School (New) - Main Works Contract",
          "amount": 53.2
        }
      ]
    },
    {
      "name": "Avium Pty Limited",
      "amount": 19.3,
      "contracts": [
        {
          "name": "Dalmeny Public School Upgrades - Main Works Contractor",
          "amount": 13.4
        },
        {
          "name": "Sutherland Public School - New Hall Design and Construct",
          "amount": 5.9
        }
      ]
    },
    {
      "name": "Every Trade Building Services Pty Limited",
      "amount": 14.5,
      "contracts": [
        {
          "name": "Westmead Public School Upgrade Main Works Contractor",
          "amount": 13.0
        },
        {
          "name": "Macquarie Fields Public School and Macquarie Fields Highs School – Boundary Fencing and Access Control Upgrade",
          "amount": 1.5
        }
      ]
    },
    {
      "name": "Growthbuilt Pty Limited",
      "amount": 13.8,
      "contracts": [
        {
          "name": "Eagle Vale High School Upgrade - Design and Construct Main Works Contractor",
          "amount": 13.8
        }
      ]
    },
    {
      "name": "Mettle NSW Pty Ltd",
      "amount": 12.8,
      "contracts": [
        {
          "name": "Newington Public School Upgrade - Design Finalisation and Construct",
          "amount": 12.8
        }
      ]
    },
    {
      "name": "Monarch Building Solutions Pty Ltd",
      "amount": 9.9,
      "contracts": [
        {
          "name": "Shoalhaven Anglican School for Public Education Upgrade",
          "amount": 9.9
        }
      ]
    },
    {
      "name": "Hpac Pty Ltd",
      "amount": 8.0,
      "contracts": [
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No 8 Surplus Spaces Cabramatta…",
          "amount": 4.0
        },
        {
          "name": "100 Public Preschool Program Design Finalisation and Construction Stream No 8 Surplus Spaces Blackett PS",
          "amount": 4.0
        }
      ]
    },
    {
      "name": "Belmadar Pty Ltd",
      "amount": 6.1,
      "contracts": [
        {
          "name": "Kingswood Public School - Design and Construct Contract",
          "amount": 6.1
        }
      ]
    },
    {
      "name": "O'Donnell & Hanlon Pty Limited",
      "amount": 5.8,
      "contracts": [
        {
          "name": "Taree and Toomelah Public Preschool - Design Finalisation and Construction",
          "amount": 5.8
        }
      ]
    },
    {
      "name": "Secure Building Solutions Pty Ltd",
      "amount": 5.3,
      "contracts": [
        {
          "name": "Cabramatta High School – Wellbeing Hub",
          "amount": 2.2
        },
        {
          "name": "Barrack Heights Public School - New Shade Canopy and Sports Fields Upgrades",
          "amount": 1.9
        },
        {
          "name": "Chifley College Senior Campus TAS Kitchen",
          "amount": 1.2
        }
      ]
    },
    {
      "name": "Alder Constructions Pty Ltd",
      "amount": 4.4,
      "contracts": [
        {
          "name": "Casino High School HPGE Major Upgrade",
          "amount": 4.4
        }
      ]
    },
    {
      "name": "Shay Brennan Constructions Pty Ltd",
      "amount": 3.1,
      "contracts": [
        {
          "name": "Timbumburi Public School - Administration Building",
          "amount": 3.1
        }
      ]
    },
    {
      "name": "Verity Construction Pty Ltd",
      "amount": 2.6,
      "contracts": [
        {
          "name": "100 Public Preschool Program – Design Finalisation and Construction of Jindabyne Preschool",
          "amount": 2.6
        }
      ]
    },
    {
      "name": "Renascent Australia Pty Ltd",
      "amount": 2.5,
      "contracts": [
        {
          "name": "Oxley High School - Replace Roofs in Buildings A-H-M and N",
          "amount": 2.5
        }
      ]
    },
    {
      "name": "Edwards Constructions (NSW) Pty Limited",
      "amount": 2.1,
      "contracts": [
        {
          "name": "Bowral High School - (HPGE) Block F TAS Upgrade",
          "amount": 2.1
        }
      ]
    },
    {
      "name": "Elec Comm Group Pty Ltd",
      "amount": 2.1,
      "contracts": [
        {
          "name": "Bayside HS - Electrical Infrastructure Upgrade",
          "amount": 2.1
        }
      ]
    },
    {
      "name": "baseline projects pty ltd",
      "amount": 1.9,
      "contracts": [
        {
          "name": "Randwick High School - Facade Upgrade",
          "amount": 1.9
        }
      ]
    },
    {
      "name": "Aurecon Australasia Pty Ltd",
      "amount": 1.5,
      "contracts": [
        {
          "name": "Nangamay PS Upgrade Stage 2 - Project Management Services from Phase 0 to 9",
          "amount": 1.5
        }
      ]
    },
    {
      "name": "Enstruct Group Pty Limited",
      "amount": 1.1,
      "contracts": [
        {
          "name": "Macquarie Park Education Campus (MPEC) Contract for Civil & Structural Engineering Services",
          "amount": 1.1
        }
      ]
    },
    {
      "name": "The Trustee for Nacs Trust",
      "amount": 1.1,
      "contracts": [
        {
          "name": "Willoughby Girls High School - Block A & K Upgrades",
          "amount": 1.1
        }
      ]
    },
    {
      "name": "Unique Building Partners Pty Ltd",
      "amount": 1.1,
      "contracts": [
        {
          "name": "Galston HS - Entry and Cattle Shed - D & C",
          "amount": 1.1
        }
      ]
    }
  ],
  "Public order and safety": [
    {
      "name": "Rogers Construction Group Pty Ltd",
      "amount": 28.5,
      "contracts": [
        {
          "name": "Badgerys Creek Station Main Contractor - RFx20251105",
          "amount": 9.1
        },
        {
          "name": "Lithgow Fire Station - Stage 2 Main Works",
          "amount": 7.2
        },
        {
          "name": "Construction of Byron Bay Fire Station",
          "amount": 6.6
        },
        {
          "name": "RFx20250815 - Main Works Head Contractor Wentworthville Fire Station",
          "amount": 5.6
        }
      ]
    },
    {
      "name": "A.W. Edwards Pty Ltd",
      "amount": 21.7,
      "contracts": [
        {
          "name": "Port Macquarie Police Station - Alterations and Additions",
          "amount": 21.7
        }
      ]
    },
    {
      "name": "J Hutchinson Pty Ltd",
      "amount": 16.6,
      "contracts": [
        {
          "name": "Bourke Police Station – Redevelopment",
          "amount": 16.6
        }
      ]
    },
    {
      "name": "Innovatus Projects Pty Ltd",
      "amount": 6.7,
      "contracts": [
        {
          "name": "Revesby Police Station Refurbishment and Upgrade",
          "amount": 6.7
        }
      ]
    },
    {
      "name": "Corporate Construction Group Pty Ltd",
      "amount": 1.0,
      "contracts": [
        {
          "name": "Main Contractor for Construction on Wauchope Fire Station",
          "amount": 1.0
        }
      ]
    },
    {
      "name": "Halbuild Pty Ltd",
      "amount": 1.0,
      "contracts": [
        {
          "name": "RFx20251002 MW Main Contractor – Jindabyne Fire Station",
          "amount": 1.0
        }
      ]
    }
  ],
  "Housing and community amenities": [
    {
      "name": "Kane Constructions Pty Ltd",
      "amount": 49.6,
      "contracts": [
        {
          "name": "Design Finalisation and Construction of Social Housing Dwellings at Glebe",
          "amount": 49.6
        }
      ]
    },
    {
      "name": "Mono Constructions Pty Ltd",
      "amount": 42.3,
      "contracts": [
        {
          "name": "Design Finalisation and construction of 43 dwellings - Glebe - BGYAT",
          "amount": 27.8
        },
        {
          "name": "Design finalisation and construction of residential building - Telopea - BGURP",
          "amount": 14.5
        }
      ]
    },
    {
      "name": "Berlina Homes Pty Ltd",
      "amount": 40.7,
      "contracts": [
        {
          "name": "Construction of 16 General Housing units - Unanderra - BGVQM",
          "amount": 9.1
        },
        {
          "name": "Design Finalisation and Construction of 12 Seniors Units - Lurnea - BGYDY",
          "amount": 8.0
        },
        {
          "name": "Construction of 10 Seniors Living Units - Eastwood",
          "amount": 6.6
        },
        {
          "name": "Construction of 10 seniors units at 96-98 Brenan St, Smithfield",
          "amount": 5.5
        },
        {
          "name": "Design Finalisation and Construction Services of 8 Seniors Living Units - Toongabbie - BGURE",
          "amount": 4.6
        },
        {
          "name": "Demolition and Construction of Seniors Living units Belfield BGXU4 and BGXU6",
          "amount": 4.3
        },
        {
          "name": "Design and Construct of Dual Occupancies - Wentworthville - BGYPK and BGYPJ",
          "amount": 2.6
        }
      ]
    },
    {
      "name": "Alliance Project Group Pty Ltd",
      "amount": 40.1,
      "contracts": [
        {
          "name": "Design Finalisation and Construction of 45 Seniors Housing units Claymore Stage 3C",
          "amount": 31.3
        },
        {
          "name": "Construction of 16 Seniors Units - Merrylands - BGYF2",
          "amount": 8.8
        }
      ]
    },
    {
      "name": "Newbuild Developments (Australia) Pty Limited",
      "amount": 39.2,
      "contracts": [
        {
          "name": "Design Finalisation and Construct for Senior Living Stage 4 - Airds - BGXQF",
          "amount": 18.3
        },
        {
          "name": "Demolition and Construction and Associated Works - Wyong - BGYFH",
          "amount": 7.1
        },
        {
          "name": "Design Finalization and Construction of Boarding House - Camden - BGX6L",
          "amount": 5.2
        },
        {
          "name": "Demolition and Construction of Seniors Living units Belfield BGXU4 and BGXU6",
          "amount": 5.0
        },
        {
          "name": "Demolition and Construction and associated works - Wyong - BGYCG",
          "amount": 3.6
        }
      ]
    },
    {
      "name": "Degree Constructions Pty Ltd",
      "amount": 34.1,
      "contracts": [
        {
          "name": "Construction of 22 Seniors Housing units - North St Marys - BGYVZ",
          "amount": 11.3
        },
        {
          "name": "Design Finalisation and Construction for Seniors Housing - Riverwood - BGZEE",
          "amount": 9.1
        },
        {
          "name": "Design Finalisation and Construction of 12 Seniors Housing units Villawood - BGYHY",
          "amount": 7.4
        },
        {
          "name": "Design Finalisation and Construction of 12 Seniors Dwellings - Blacktown - BGYPW",
          "amount": 6.3
        }
      ]
    },
    {
      "name": "Monarch Building Solutions Pty Ltd",
      "amount": 24.0,
      "contracts": [
        {
          "name": "Design Finalisation and Construction of 29 Housing Units Goulburn BH2NP",
          "amount": 16.7
        },
        {
          "name": "Construction of 12 General Housing Units - Wagga Wagga",
          "amount": 5.8
        },
        {
          "name": "Construction of Core and Cluster Pilot",
          "amount": 1.5
        }
      ]
    },
    {
      "name": "Tradelink Construction Pty Limited",
      "amount": 18.1,
      "contracts": [
        {
          "name": "Design Finalisation and Construction of 24 Seniors Living Units - South Granville BGWYQ",
          "amount": 12.7
        },
        {
          "name": "Design Finalisation and Construction of 8 General Housing dwellings - South Granville - BGWYR",
          "amount": 5.4
        }
      ]
    },
    {
      "name": "O'Donnell & Hanlon Pty Limited",
      "amount": 17.8,
      "contracts": [
        {
          "name": "Construction of 18 Units - Casino - BGZDY",
          "amount": 10.4
        },
        {
          "name": "Construction of 13 Units - Alstonville",
          "amount": 7.4
        }
      ]
    },
    {
      "name": "Tom Zeaiter Constructions Pty Ltd",
      "amount": 17.4,
      "contracts": [
        {
          "name": "Design Finalisation and Construction of 18 Seniors dwellings - Lalor Park - BGYMP",
          "amount": 9.3
        },
        {
          "name": "Design Finalisation and Construction of 14 General Housing - St Marys - BGUV3",
          "amount": 8.1
        }
      ]
    },
    {
      "name": "B.m.d Constructions Pty Limited",
      "amount": 15.9,
      "contracts": [
        {
          "name": "Civil Contracting Services Cooma BGYV7",
          "amount": 15.9
        }
      ]
    },
    {
      "name": "Jefe Group Pty Ltd",
      "amount": 13.9,
      "contracts": [
        {
          "name": "Design and Construction of 7 General Housing Townhouses - Merrylands - BGWZD",
          "amount": 4.0
        },
        {
          "name": "Demolition, Design Finalisation and Construction of General Housing Sylvania - BGWYE",
          "amount": 3.6
        },
        {
          "name": "Construction of Manor Houses",
          "amount": 1.9
        },
        {
          "name": "Construction of Manor Houses (2)",
          "amount": 1.8
        },
        {
          "name": "Construction of Manor Houses (3)",
          "amount": 1.6
        },
        {
          "name": "Construction of Dual Occupancy",
          "amount": 1.0
        }
      ]
    },
    {
      "name": "Royal Contractors Pty Ltd",
      "amount": 9.7,
      "contracts": [
        {
          "name": "Construction of 10 General Housing Units - Orange",
          "amount": 5.2
        },
        {
          "name": "Construction of 9 General Housing Units at Parkes",
          "amount": 4.5
        }
      ]
    },
    {
      "name": "T.f Woollam & Son Pty Ltd",
      "amount": 7.8,
      "contracts": [
        {
          "name": "Demolition and Construction and Associated Works - Casino - BGZE2",
          "amount": 7.8
        }
      ]
    },
    {
      "name": "Corben Constructions Pty Ltd",
      "amount": 6.6,
      "contracts": [
        {
          "name": "Design Finalisation and Construction of 11 Townhouses - Peakhurst - BGGM7",
          "amount": 6.6
        }
      ]
    },
    {
      "name": "Master Building Group Pty Ltd",
      "amount": 5.1,
      "contracts": [
        {
          "name": "D&C 65 Mather St.",
          "amount": 1.3
        },
        {
          "name": "D&C 48 Mather St.",
          "amount": 1.3
        },
        {
          "name": "Finalise Design and Construct (D&C) Duplex at 21 Somers Drive Watanobbi NSW 2256",
          "amount": 1.3
        },
        {
          "name": "Residential Design and Construct at 154 Wantigong Road NORTH ALBURY NSW 2640",
          "amount": 1.2
        }
      ]
    },
    {
      "name": "Graph Builders Pty Ltd",
      "amount": 5.0,
      "contracts": [
        {
          "name": "Design Finalization and Construct of 9 Townhouses - Maryland - BGWY9",
          "amount": 5.0
        }
      ]
    },
    {
      "name": "Kingston Building Pty Ltd",
      "amount": 4.9,
      "contracts": [
        {
          "name": "Construction of Medium Density Housing Program - Tranche 7 - Newcastle and Central Coast",
          "amount": 1.3
        },
        {
          "name": "Construction of Medium Density Housing Program - Tranche 7 - Newcastle and Central Coast (2)",
          "amount": 1.3
        },
        {
          "name": "Construction of Medium Density Housing Program - Tranche 7 - Newcastle and Central Coast (3)",
          "amount": 1.2
        },
        {
          "name": "Construction of Medium Density Housing Program - Tranche 7 - Newcastle and Central Coast (4)",
          "amount": 1.1
        }
      ]
    },
    {
      "name": "Metricon Homes Pty Ltd as trustee for Metricon Homes Unit Trust",
      "amount": 4.3,
      "contracts": [
        {
          "name": "Design and Construction of Dual Occupancy Houses for Tranche 6 - Albury - BH2NX",
          "amount": 1.1
        },
        {
          "name": "Design and Construction of Dual Occupancy Houses for Tranche 6 - Albury - BH2NY",
          "amount": 1.1
        },
        {
          "name": "Design and Construction of Dual Occupancy Houses for Tranche 6 - Albury - BH2P2",
          "amount": 1.1
        },
        {
          "name": "Design and Construction of Dual Occupancy Houses for Tranche 6 - Albury - BH2P2 (2)",
          "amount": 1.0
        }
      ]
    },
    {
      "name": "Hpac Pty Ltd",
      "amount": 4.2,
      "contracts": [
        {
          "name": "Design Finalisation and Construction of 6 Town Houses East Lismore - BGYYE",
          "amount": 4.2
        }
      ]
    },
    {
      "name": "New South Homes Pty Ltd",
      "amount": 3.8,
      "contracts": [
        {
          "name": "D&C Crawford St, Old Guildford",
          "amount": 1.3
        },
        {
          "name": "Design and Construct (D&C) Duplex at 34 Aplin Road, Bonnyrigg Heights NSW 2177",
          "amount": 1.3
        },
        {
          "name": "D&C Aitape Crescent, Whalan",
          "amount": 1.2
        }
      ]
    },
    {
      "name": "the Building Supply Co Pty Ltd",
      "amount": 2.6,
      "contracts": [
        {
          "name": "Design and Construct (D&C) Duplex at 20 Bolton Street, Wagga Wagga NSW 2650",
          "amount": 1.4
        },
        {
          "name": "Design and Construct (D&C) Duplex at 131 Macauley Street, Deniliquin NSW 2710",
          "amount": 1.2
        }
      ]
    },
    {
      "name": "Simpson Building Group Pty Ltd",
      "amount": 2.2,
      "contracts": [
        {
          "name": "Construction of Manor Houses",
          "amount": 2.2
        }
      ]
    },
    {
      "name": "Westbury Constructions Pty Ltd",
      "amount": 1.6,
      "contracts": [
        {
          "name": "Finalise Design and Construct Duplex at 13 Main Street, Cundletown NSW 2430",
          "amount": 1.6
        }
      ]
    },
    {
      "name": "Ctq Group Pty Ltd",
      "amount": 1.3,
      "contracts": [
        {
          "name": "Design and Construction (D&C) Dwellings at 7 Rainbow Street, South Wentworthville NSW 2145",
          "amount": 1.3
        }
      ]
    },
    {
      "name": "Winsman Group Pty Ltd",
      "amount": 1.1,
      "contracts": [
        {
          "name": "Residential Design and Construct at 60 Garoogong Road SPRINGDALE HEIGHTS NSW 2641",
          "amount": 1.1
        }
      ]
    }
  ],
  "Environmental protection": [
    {
      "name": "Abergeldie Contractors Pty Limited",
      "amount": 21.2,
      "contracts": [
        {
          "name": "8&9 - Carrs, Capitts & Bunberoo Works",
          "amount": 21.2
        }
      ]
    },
    {
      "name": "Brefni Pty Ltd",
      "amount": 20.2,
      "contracts": [
        {
          "name": "Northern Basin - Fishway Construction",
          "amount": 20.2
        }
      ]
    },
    {
      "name": "Saunders Civilbuild Pty Ltd",
      "amount": 10.6,
      "contracts": [
        {
          "name": "Bridge Replacement",
          "amount": 10.6
        }
      ]
    },
    {
      "name": "Fulton Hogan Industries Pty Ltd",
      "amount": 7.2,
      "contracts": [
        {
          "name": "Lane Upgrade",
          "amount": 7.2
        }
      ]
    },
    {
      "name": "Fulton Hogan Construction Pty Ltd",
      "amount": 5.3,
      "contracts": [
        {
          "name": "of Mungo Brush Road - Stage 2 Construction",
          "amount": 5.3
        }
      ]
    },
    {
      "name": "Icg - Wagga Pty Ltd",
      "amount": 4.0,
      "contracts": [
        {
          "name": "Depot Office Construction",
          "amount": 4.0
        }
      ]
    },
    {
      "name": "Davey Grinter Civil Constructions Pty Ltd",
      "amount": 3.2,
      "contracts": [
        {
          "name": "Brindabella Stage 2 FAFT Capital Upgrade_Webbs Ridge and Doctors Flat",
          "amount": 3.2
        }
      ]
    },
    {
      "name": "Bluestone Building Group Pty Ltd",
      "amount": 2.7,
      "contracts": [
        {
          "name": "and Shed Redevelopment - Killalea Depot",
          "amount": 2.7
        }
      ]
    },
    {
      "name": "Specialised Geo Pty Ltd",
      "amount": 2.7,
      "contracts": [
        {
          "name": "Ridge Road (KNP5) CH50.8km Stabilisation Project in Kosciuszko National Park",
          "amount": 2.7
        }
      ]
    },
    {
      "name": "O'Donnell & Hanlon Pty Limited",
      "amount": 1.7,
      "contracts": [
        {
          "name": "Works - Redevelopment of Kyogle Field Depot Building",
          "amount": 1.7
        }
      ]
    },
    {
      "name": "Christie Civil Pty Ltd",
      "amount": 1.6,
      "contracts": [
        {
          "name": "Farm Road Renewal Stage 2 Drainage & Pavement",
          "amount": 1.6
        }
      ]
    },
    {
      "name": "Upbuild Constructions Pty Ltd",
      "amount": 1.6,
      "contracts": [
        {
          "name": "of Custom-Designed Office Building Bombah Point Depot",
          "amount": 1.6
        }
      ]
    },
    {
      "name": "Bega Valley Construction",
      "amount": 1.2,
      "contracts": [
        {
          "name": "Beach Campground Amenities Building Upgrade",
          "amount": 1.2
        }
      ]
    },
    {
      "name": "Blue Mountains Civil Contracting Pty Ltd",
      "amount": 1.1,
      "contracts": [
        {
          "name": "National Park and State Conservation Area Fire Access and Fire Trail Upgrade",
          "amount": 1.1
        }
      ]
    },
    {
      "name": "Dukes Earthmoving Pty Limited",
      "amount": 1.1,
      "contracts": [
        {
          "name": "Upgrade at Glowworm Tunnel and Maiyingu Marragu Intersection and Construction of Bungleboori Day Use Area…",
          "amount": 1.1
        }
      ]
    }
  ],
  "Recreation, culture and religion": [
    {
      "name": "John Holland Pty Ltd",
      "amount": 285.4,
      "contracts": [
        {
          "name": "Penrith Football Stadium Redevelopment - Main Works Contract PSR",
          "amount": 285.4
        }
      ]
    },
    {
      "name": "Richard Crookes Constructions Pty Limited",
      "amount": 279.7,
      "contracts": [
        {
          "name": "Main Works Contractor for Powerhouse Ultimo Revitalisation Project.",
          "amount": 279.7
        }
      ]
    },
    {
      "name": "Watpac Construction Pty Ltd",
      "amount": 52.7,
      "contracts": [
        {
          "name": "Bank Street Park",
          "amount": 52.7
        }
      ]
    },
    {
      "name": "Rees Electrical Pty Ltd",
      "amount": 2.8,
      "contracts": [
        {
          "name": "McDonald Jones Stadium - Stadium Sports Lights Project.",
          "amount": 2.8
        }
      ]
    },
    {
      "name": "Freyssinet Australia Pty Ltd",
      "amount": 2.4,
      "contracts": [
        {
          "name": "Building Remediation and Maintenance Works - WIN Sports and Entertainment Centres",
          "amount": 2.4
        }
      ]
    },
    {
      "name": "Duratec Limited",
      "amount": 1.0,
      "contracts": [
        {
          "name": "Newcastle Showground Show Association Office and Open Grandstand Remedial Works",
          "amount": 1.0
        }
      ]
    }
  ],
  "Economic affairs": [
    {
      "name": "Fulton Hogan Construction Pty Ltd",
      "amount": 193.3,
      "contracts": [
        {
          "name": "P21-2710: Parkes SAP - Stage 1 Enabling Works Contract",
          "amount": 193.3
        }
      ]
    }
  ],
  "Social protection": [
    {
      "name": "Solve Civil Pty Ltd",
      "amount": 2.2,
      "contracts": [
        {
          "name": "con_12939 Balund-a (Tabulam) Resilience Improvement Works (prj_6071)",
          "amount": 2.2
        }
      ]
    },
    {
      "name": "Newby Constructions Pty Ltd",
      "amount": 1.7,
      "contracts": [
        {
          "name": "con_12923 Construction Contract - Southern Demolition & Excavation Services",
          "amount": 1.7
        }
      ]
    }
  ]
}
;

for (const [fn, companies] of Object.entries(CONSTRUCTION_AWARDS)) {
  for (const company of companies) {
    const sum = Math.round(company.contracts.reduce((total, row) => total + row.amount, 0) * 10) / 10;
    if (sum !== company.amount) {
      throw new Error(`${fn} / ${company.name} contracts ${sum} do not match ${company.amount}`);
    }
  }
}
